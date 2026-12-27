import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Modal, View, type ScrollViewInstance } from "react-native";
import { chooseVoice, explain, finishSetup, logOut, saveSim, type AiVoice } from "@/lib/api";
import { askForNumber, getOverview, getReceptionist, saveAssistant, type MyLine } from "@/lib/assistant";
import type { Knowledge } from "@/lib/knowledge";
import { useSession } from "@/lib/session";
import { tenDigits } from "@/lib/digits";
import { letItRing } from "@/lib/ring";
import type { SimChoice } from "@/lib/sim";
import Ring from "../../modules/ring";
import SimCalls from "../../modules/simcalls";
import { Needs, setupNeeds, useNeeds } from "./Allow";
import { VoiceCards } from "./ChooseVoice";
import { ConnectCalls, isConnected } from "./ConnectCalls";
import { box, Part, Toggle } from "./Flow";
import { Forward } from "./Intro";
import { KnowledgeBase } from "./KnowledgeBase";
import { AnswerChoices, asAnswers, wrongTimes, type Answers } from "./ReceptionistSetup";
import { SetupPage } from "./SetupPage";
import { SimPicker } from "./SimPicker";
import { Button, colors, Notice, Quiet, T, Waiting } from "./ui";

const STEPS = ["Phone", "SIM", "Calls", "Voice", "Answers", "Teach"];
const TEXT = [
  { art: require("../../assets/step-call.png"), title: "Allow", blue: "these first", text: "Your AI needs these to work with the calls on this phone." },
  { art: require("../../assets/emblem.png"), title: "Choose", blue: "your SIM", text: "Pick the number that people call you on. You can change it later in Profile." },
  { art: require("../../assets/robot-in.png"), title: "Send missed calls", blue: "to AI", text: "You keep your own number. Your callers notice no change." },
  { title: "Choose", blue: "your AI’s voice", text: "Tap one to hear it. You can change it later in Profile." },
  { art: require("../../assets/step-script.png"), title: "How", blue: "your AI answers", text: "This is how it talks to your callers. You can change it later in Profile." },
  { art: require("../../assets/step-tell.png"), title: "Teach", blue: "your AI", text: "Tell it what it may say to callers. You can skip this and do it later in Profile." },
];

/** Everything that has to be set up, once, before a new person uses the app. */
export function Onboarding() {
  const { me, setMe, leave } = useSession();
  const page = useRef<ScrollViewInstance>(null);
  const [needs] = useState(setupNeeds);
  const allow = useNeeds(needs);
  const [step, setStep] = useState(0);
  const [line, setLine] = useState<MyLine | null>(null);
  const [connected, setConnected] = useState(isConnected);
  const [voice, setVoice] = useState<AiVoice | null>(me?.ai_voice ?? null);
  const [sim, setSim] = useState<SimChoice | null>(() => (me?.sim ? { id: SimCalls?.chosenSim() ?? "", name: me.sim.name, phone: tenDigits(me.sim.phone) ?? "" } : null));
  const [simError, setSimError] = useState("");
  const [taught, setTaught] = useState(false);
  const [answers, setAnswers] = useState<Answers | null>(null);
  const [rings, setRings] = useState(() => !!Ring?.isOn());
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(() => {
    const failed = (error: unknown) => setNote(explain(error).message);
    getReceptionist().then((found) => setLine(found.line)).catch(failed);
    getOverview().then((found) => setAnswers((now) => now ?? asAnswers(found.settings))).catch(failed);
  }, []);
  useEffect(load, [load]);
  const know = useCallback(({ facts, contacts, calendar }: Knowledge) => setTaught(!!calendar || contacts.length > 0 || facts.some(({ verification }) => verification === "verified")), []);

  function go(to: number) {
    setNote("");
    setStep(to);
    page.current?.scrollTo({ y: 0, animated: false });
  }
  /** The number box is under the SIMs, so on a small phone it may be out of sight. */
  const showNumber = () => setTimeout(() => page.current?.scrollToEnd({ animated: true }), 120);
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setNote("");
    try {
      await work();
    } catch (error) {
      setNote(explain(error).message);
    }
    setBusy(false);
  }
  const saveVoice = () => run(async () => {
    if (!me || !voice) return;
    if (voice !== me.ai_voice) await chooseVoice(voice);
    setMe({ ...me, ai_voice: voice });
    go(4);
  });
  const keepSim = () => {
    if (!me || !sim) return;
    if (!tenDigits(sim.phone)) {
      setSimError("Enter a 10 digit mobile number.");
      showNumber();
      return;
    }
    void run(async () => {
      const saved = await saveSim(sim);
      SimCalls?.setChosenSim(sim.id);
      setMe({ ...me, sim: saved.sim });
      go(2);
    });
  };
  const saveAnswers = () => {
    if (!answers) return;
    const wrong = wrongTimes(answers);
    if (wrong) return setNote(wrong);
    void run(async () => {
      await saveAssistant(answers.language, answers.note, answers.handling);
      go(5);
    });
  };
  const ringMe = (want: boolean) => run(async () => {
    if (!want) Ring?.turnOff();
    const on = want && (await letItRing());
    setRings(on);
    if (want && !on) setNote("Notifications are off for AskByCall. Allow them in your phone’s settings.");
  });
  const finish = () => run(async () => {
    await finishSetup();
    if (me) setMe({ ...me, set_up: true });
  });
  const out = () => void logOut().then(() => leave()).catch(() => leave());

  const microphone = !!allow.has?.[0], allowed = !!allow.has?.every(Boolean);
  // A phone or a SIM plan that cannot do a step must not lock the person out of the app.
  const foot = [
    <>
      {allowed ? <Forward text="Continue" onPress={() => go(1)} /> : <Forward text={allow.asking ? "Please wait" : allow.refused ? "Open settings" : "Allow"} arrow={false} disabled={allow.asking || !allow.has} onPress={() => void allow.ask()} />}
      {allow.refused && microphone ? <Quiet color="#16429a" text="Do this later" disabled={allow.asking} onPress={() => go(1)} /> : <Quiet color="#16429a" text="Log out" disabled={allow.asking} onPress={out} />}
    </>,
    <>
      <Forward text={busy ? "Please wait" : "Continue"} disabled={!sim || busy} onPress={keepSim} />
      <Quiet color="#16429a" text="Do this later" disabled={busy} onPress={() => go(2)} />
    </>,
    connected || line?.state === "asked" ? <Forward text="Continue" onPress={() => go(3)} /> : (
      <>
        {line?.state === "none" && <Forward text={busy ? "Please wait" : "Ask for real calls"} arrow={false} disabled={busy} onPress={() => void run(async () => setLine(await askForNumber()))} />}
        <Quiet color="#16429a" text="Do this later" disabled={busy} onPress={() => go(3)} />
      </>
    ),
    <Forward key="voice" text={busy ? "Please wait" : "Continue"} disabled={!voice || busy} onPress={() => void saveVoice()} />,
    <Forward key="answers" text={busy ? "Please wait" : "Continue"} disabled={!answers || busy} onPress={saveAnswers} />,
    <>
      {taught && <Forward text={busy ? "Please wait" : "Finish"} arrow={false} disabled={busy} onPress={() => void finish()} />}
      {!taught && <Quiet color="#16429a" text={busy ? "Please wait" : "Skip for now"} disabled={busy} onPress={() => void finish()} />}
    </>,
  ][step];

  return (
    <Modal animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => (step ? go(step - 1) : BackHandler.exitApp())}>
      <SetupPage page={page} step={step} names={STEPS} {...TEXT[step]} onBack={step ? () => go(step - 1) : undefined} foot={<><Notice text={note} />{foot}</>}>
        {step === 0 && <Needs cards needs={needs} {...allow} />}
        {step === 1 && <SimPicker centered value={sim} error={simError} onChange={(next) => { if (next.id !== sim?.id) showNumber(); setSim(next); setSimError(""); }} />}
        {step === 2 && (!line ? (note ? <Button text="Try again" onPress={() => { setNote(""); load(); }} /> : <Waiting />) : line.state === "ready" ? <ConnectCalls number={line.number} shared={!!line.shared} onChange={setConnected} /> : (
          <View style={[box.card, { gap: 14 }]}>
            <T size="heading">{line.state === "asked" ? "We are checking your request" : "Real calls need our OK first"}</T>
            <T>We check each request ourselves, because real calls cost money. Until then you can talk to your AI in the app.</T>
          </View>
        ))}
        {step === 3 && <VoiceCards big value={voice} onChange={setVoice} />}
        {step === 4 && (!answers ? (note ? <Button text="Try again" onPress={() => { setNote(""); load(); }} /> : <Waiting />) : (
          <>
            <AnswerChoices value={answers} onChange={(next) => { setNote(""); setAnswers(next); }} />
            {!!Ring && (
              <Part icon="bell" title="When your AI has a result">
                <Toggle text="Ring my phone" on={rings} onChange={(want) => void ringMe(want)} />
                <T size="small" color={colors.text2}>This is a call inside the app. It costs no phone minutes.</T>
              </Part>
            )}
          </>
        ))}
        {step === 5 && <KnowledgeBase onChange={know} />}
      </SetupPage>
    </Modal>
  );
}

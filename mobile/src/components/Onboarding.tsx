import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Modal, View, type ScrollViewInstance } from "react-native";
import { chooseVoice, explain, finishSetup, logOut, type AiVoice } from "@/lib/api";
import { askForNumber, getReceptionist, type MyLine } from "@/lib/assistant";
import type { Knowledge } from "@/lib/knowledge";
import { useSession } from "@/lib/session";
import { Needs, setupNeeds, useNeeds } from "./Allow";
import { VoiceCards } from "./ChooseVoice";
import { ConnectCalls, isConnected } from "./ConnectCalls";
import { box, Flow, Steps } from "./Flow";
import { Forward } from "./Intro";
import { KnowledgeBase } from "./KnowledgeBase";
import { Button, colors, Notice, Quiet, T, Waiting } from "./ui";

const STEPS = ["Phone", "Calls", "Voice", "Teach"];
const TEXT = [
  ["Connect your SIM", "Your AI needs these to work with the calls on this phone."],
  ["Send missed calls to AI", "You keep your own number. Your callers notice no change."],
  ["Choose your AI’s voice", "Tap one to hear it. You can change it later in Profile."],
  ["Teach your AI", "Tell it what it may say to callers. You can skip this and do it later in Profile."],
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
  const [taught, setTaught] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(() => { getReceptionist().then((found) => setLine(found.line)).catch((error) => setNote(explain(error).message)); }, []);
  useEffect(load, [load]);
  const know = useCallback(({ facts, contacts }: Knowledge) => setTaught(contacts.length > 0 || facts.some(({ verification }) => verification === "verified")), []);

  function go(to: number) {
    setNote("");
    setStep(to);
    page.current?.scrollTo({ y: 0, animated: false });
  }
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
    go(3);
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
      {allow.refused && microphone ? <Quiet text="Do this later" disabled={allow.asking} onPress={() => go(1)} /> : <Quiet text="Log out" disabled={allow.asking} onPress={out} />}
    </>,
    connected ? <Forward text="Continue" onPress={() => go(2)} /> : <Quiet text="Do this later" onPress={() => go(2)} />,
    <Forward key="voice" text={busy ? "Please wait" : "Continue"} disabled={!voice || busy} onPress={() => void saveVoice()} />,
    <>
      {taught && <Forward text={busy ? "Please wait" : "Finish"} arrow={false} disabled={busy} onPress={() => void finish()} />}
      {!taught && <Quiet text={busy ? "Please wait" : "Skip for now"} disabled={busy} onPress={() => void finish()} />}
    </>,
  ][step];

  return (
    <Modal animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => (step ? go(step - 1) : BackHandler.exitApp())}>
      <Flow page={page} title="Set up AskByCall" onBack={step ? () => go(step - 1) : undefined} foot={<><Notice text={note} />{foot}</>}>
        <Steps names={STEPS} at={step} />
        <View style={{ gap: 4 }}><T size="title">{TEXT[step][0]}</T><T color={colors.text2}>{TEXT[step][1]}</T></View>
        {step === 0 && <View style={box.card}><Needs needs={needs} {...allow} /></View>}
        {step === 1 && (!line ? (note ? <Button text="Try again" onPress={() => { setNote(""); load(); }} /> : <Waiting />) : line.state === "ready" ? <ConnectCalls number={line.number} shared={!!line.shared} onChange={setConnected} /> : (
          <View style={[box.card, { gap: 14 }]}>
            <T size="heading">{line.state === "asked" ? "We are checking your request" : "Ask for real calls"}</T>
            <T>We check each request ourselves, because real calls cost money. Until then you can talk to your AI in the app.</T>
            {line.state === "none" && <Button text="Ask" disabled={busy} onPress={() => void run(async () => setLine(await askForNumber()))} />}
          </View>
        ))}
        {step === 2 && <VoiceCards value={voice} onChange={setVoice} />}
        {step === 3 && <KnowledgeBase onChange={know} />}
      </Flow>
    </Modal>
  );
}

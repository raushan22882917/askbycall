import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, BackHandler, Modal, View, type ScrollViewInstance } from "react-native";
import { explain, finishSetup, logOut, saveSettings, saveSim, type AiVoice } from "@/lib/api";
import { askForNumber, getOverview, getReceptionist, saveAssistant, type MyLine } from "@/lib/assistant";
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
import { Icon, type IconName } from "./Icon";
import { Forward } from "./Intro";
import { CATEGORIES } from "@/lib/knowledge";
import { Easy, Topic, useKnowledge, Waits } from "./KnowledgeBase";
import { AfterChoice, AskChoice, asAnswers, KindChoice, SharingChoice, SpeakChoice, WhenChoice, wrongTimes, type Answers } from "./ReceptionistSetup";
import { SetupPage } from "./SetupPage";
import { SimPicker } from "./SimPicker";
import { Button, colors, Field, Notice, Quiet, T, Waiting } from "./ui";

const STEPS = ["Use", "About you", ...CATEGORIES.map(([, title]) => title), "Preferences", "Your phone"];
const TOPIC = 2, PREFERENCES = TOPIC + CATEGORIES.length, PHONE = PREFERENCES + 1; // Where these pages are.
const TEXT = [
  { art: require("../../assets/robot-out.png"), title: "Let’s Personalize Your AI", text: "Tell us how you want to use AskByCall. Your AI then asks callers the right questions." },
  { title: "Your Basic Information", text: "This helps your AI introduce itself and speak for you on calls." },
  ...[
    "Write what your AI may use on calls. Every box is optional.", "Your AI can tell callers when to reach you.", "Tell your AI what matters in a call.",
    "Your AI then knows who is who.", "Your AI gives these answers in your words.", "What your AI should know if something goes wrong.",
  ].map((text, i) => ({ tag: `Knowledge Base, ${i + 1} of ${CATEGORIES.length}`, title: CATEGORIES[i][1], text })),
  { title: "Permissions & Preferences", text: "Control what your AI may tell callers, and what it asks them." },
  { title: "Connect Your Phone", text: "You keep your own number. Your AI takes the calls you miss." },
];
const BLUE = "#16429a"; // Dark enough to read on the waves.

/** A finished part of the last step. */
const Done = ({ icon, title, text, onChange }: { icon: IconName; title: string; text: string; onChange?: () => void }) => (
  <View style={[box.card, { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 20 }]}>
    <View style={[box.badge, { backgroundColor: "#d3f2e5" }]}><Icon name={icon} color="#0f7a4c" /></View>
    <View style={{ flex: 1 }}><T size="strong">{title}</T><T size="small" color={colors.text2}>{text}</T></View>
    {onChange && <Quiet text="Change" label={`Change ${title}`} onPress={onChange} />}
  </View>
);

/** Everything that has to be set up, once, before a new person uses the app. */
export function Onboarding() {
  const { me, setMe, leave } = useSession();
  const page = useRef<ScrollViewInstance>(null);
  const [needs] = useState(setupNeeds);
  const allow = useNeeds(needs);
  const [step, setStep] = useState(0);
  const [side, setSide] = useState(0); // The next page comes from the right, an earlier one from the left.
  const [line, setLine] = useState<MyLine | null>(null);
  const [connected, setConnected] = useState(isConnected);
  const [voice, setVoice] = useState<AiVoice | null>(me?.ai_voice ?? null);
  const [sim, setSim] = useState<SimChoice | null>(() => (me?.sim ? { id: SimCalls?.chosenSim() ?? "", name: me.sim.name, phone: tenDigits(me.sim.phone) ?? "" } : null));
  const [simError, setSimError] = useState("");
  const [picking, setPicking] = useState(!me?.sim); // The SIM is not chosen yet, or is being changed.
  const [name, setName] = useState(me?.first_name ?? "");
  const [nameError, setNameError] = useState("");
  const [answers, setAnswers] = useState<Answers | null>(null);
  const [rings, setRings] = useState(() => !!Ring?.isOn());
  const known = useKnowledge(answers?.handling.person);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(() => {
    const failed = (error: unknown) => setNote(explain(error).message);
    getReceptionist().then((found) => setLine(found.line)).catch(failed);
    getOverview().then((found) => setAnswers((now) => now ?? asAnswers(found.settings))).catch(failed);
  }, []);
  useEffect(load, [load]);
  function go(to: number) {
    setNote("");
    known.setNote("");
    setSide(to < step ? -1 : 1);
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
  const keep = async () => { if (answers) await saveAssistant(answers.language, answers.note, answers.handling); };
  const saveKind = () => {
    if (!answers?.handling.person) return setNote("Choose one to go on. You can change it later.");
    void run(async () => { await keep(); go(1); });
  };
  const saveBasics = () => {
    const mine = name.replace(/\s+/g, " ").trim();
    if (!me || !answers) return;
    if (!mine) { setNameError("Enter your name."); page.current?.scrollTo({ y: 0 }); return; }
    if (!voice) return setNote("Choose a voice for your AI.");
    void run(async () => {
      await saveSettings(mine, me.language, voice);
      await keep();
      setMe({ ...me, first_name: mine, ai_voice: voice });
      go(TOPIC);
    });
  };
  const savePreferences = () => {
    if (!answers) return;
    const wrong = wrongTimes(answers);
    if (wrong) return setNote(wrong);
    void run(async () => { await keep(); go(PHONE); });
  };
  const topic = CATEGORIES[step - TOPIC]?.[0];
  /** Saves the boxes of this page, or all of them, and goes on. */
  const saveTopic = (to: number, all?: boolean) => void known.save(all ? undefined : topic).then((done) => { if (done) go(to); });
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
      setPicking(false);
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
  const askOut = () => Alert.alert("Log out?", "You can log in again and finish the setup later.", [{ text: "Stay", style: "cancel" }, { text: "Log out", onPress: () => out() }]);
  const out = () => void logOut().then(() => leave()).catch(() => leave());

  const microphone = !!allow.has?.[0], allowed = !!allow.has?.every(Boolean);
  const change = (next: Answers) => { setNote(""); setAnswers(next); };
  const wait = busy ? "Please wait" : "";
  const edit = answers && { value: answers, onChange: change };
  const loading = note ? <Button text="Try again" onPress={() => { setNote(""); load(); }} /> : <Waiting />;
  const asking = line?.state === "none";
  // A phone or a SIM plan that cannot do a step must not lock the person out of the app.
  const finishing = <Forward text={wait || "Finish"} arrow={false} disabled={busy} onPress={() => void finish()} />;
  const next = busy || !!known.busy || !answers ? undefined : topic ? () => saveTopic(step + 1) : step === PREFERENCES ? savePreferences : [saveKind, saveBasics][step];
  const later = <Quiet color={BLUE} text="Do this later" disabled={busy || allow.asking} onPress={() => void finish()} />;
  const [foot, under] = [
    () => [<Forward key="kind" text={wait || "Continue"} disabled={busy || !answers} onPress={saveKind} />],
    () => [<Forward key="basics" text={wait || "Continue"} disabled={busy || !answers} onPress={saveBasics} />],
    ...CATEGORIES.map(([key]) => () => [<Forward key={key} text={known.busy ? "Please wait" : "Continue"} disabled={!!known.busy} onPress={() => saveTopic(step + 1)} />, <Quiet key="skip" color={BLUE} text="Skip the Knowledge Base" disabled={!!known.busy} onPress={() => saveTopic(PREFERENCES, true)} />]),
    () => [<Forward key="prefs" text={wait || "Continue"} disabled={busy || !answers} onPress={savePreferences} />],
    () => {
      if (!allowed) return [<Forward key="allow" text={allow.asking ? "Please wait" : allow.refused ? "Open settings" : "Allow"} arrow={false} disabled={allow.asking || !allow.has} onPress={() => void allow.ask()} />, allow.refused && microphone && later];
      if (picking) return [<Forward key="sim" text={wait || "Save"} arrow={false} disabled={!sim || busy} onPress={keepSim} />, later];
      if (connected || line?.state === "asked") return [finishing];
      return [asking ? <Forward key="ask" text={wait || "Ask for real calls"} arrow={false} disabled={busy} onPress={() => void run(async () => setLine(await askForNumber()))} /> : finishing, asking && later];
    },
  ][step]();

  return (
    <Modal animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => (step ? go(step - 1) : BackHandler.exitApp())}>
      <SetupPage page={page} step={step} names={STEPS} side={side} {...TEXT[step]} onBack={step && !known.busy ? () => go(step - 1) : undefined} onNext={next} onLeave={step ? undefined : askOut} note={<Notice text={note || (topic && known.note)} />} foot={foot} under={under}>
        {step === 0 && (edit ? <KindChoice {...edit} /> : loading)}
        {step === 1 && (!edit ? loading : (
          <>
            <Part icon="person" title="About you">
              <Field label="Your name" error={nameError} autoComplete="name-given" maxLength={40} value={name} onChangeText={(to) => { setName(to); setNameError(""); }} />
              <View style={{ gap: 6 }}>
                <T size="strong">How your AI introduces you</T>
                <View style={{ padding: 14, borderRadius: 16, backgroundColor: colors.bg2 }}><T>{`Hello! I’m the AI assistant for ${name.trim() || "you"}. ${name.trim() || "The person you called"} is not available right now, so I will write down your message.`}</T></View>
                <T size="small" color={colors.text2}>It says this in the caller’s language. It always says that it is an AI.</T>
              </View>
            </Part>
            <SpeakChoice {...edit} />
            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Icon name="speaker" /><T size="heading">Voice of your AI</T></View>
              <VoiceCards value={voice} onChange={(to) => { setNote(""); setVoice(to); }} />
            </View>
          </>
        ))}
        {!!topic && (
          <>
            <Waits known={known} />
            <View style={box.card}><Topic category={topic} known={known} /></View>
            {step === TOPIC ? <Easy known={known} toTop={() => page.current?.scrollTo({ y: 0 })} /> : <T size="small" color={colors.text2}>Never write a password, OTP or bank detail.</T>}
          </>
        )}
        {step === PREFERENCES && (!edit ? loading : (
          <>
            <SharingChoice {...edit} />
            <WhenChoice {...edit} />
            <AskChoice {...edit} />
            <AfterChoice {...edit}>{!!Ring && <Toggle text="Ring my phone with the result, inside the app" on={rings} onChange={(want) => void ringMe(want)} />}</AfterChoice>
          </>
        ))}
        {step === PHONE && (
          <>
            {!allowed ? <Needs cards needs={needs} {...allow} /> : <Done icon="shield" title="Phone permissions" text="All allowed" />}
            {allowed && (picking ? <SimPicker centered value={sim} error={simError} onChange={(next) => { if (next.id !== sim?.id) showNumber(); setSim(next); setSimError(""); }} />
              : <Done icon="sim" title={me?.sim?.name || "Your number"} text={me?.sim ? `+91 ${tenDigits(me.sim.phone) ?? ""}` : ""} onChange={() => setPicking(true)} />)}
            {allowed && !picking && (!line ? loading : line.state === "ready" ? <ConnectCalls number={line.number} shared={!!line.shared} onChange={setConnected} /> : (
              <View style={[box.card, { gap: 10 }]}>
                <T size="heading">{line.state === "asked" ? "We are checking your request" : "Real calls need our OK first"}</T>
                <T>We check each request ourselves, because real calls cost money. Until then you can talk to your AI in the app.</T>
              </View>
            ))}
          </>
        )}
      </SetupPage>
    </Modal>
  );
}

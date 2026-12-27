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
import { Talk, Topic, useKnowledge, Waits } from "./KnowledgeBase";
import { AfterChoice, AskChoice, asAnswers, inWords, KindChoice, SharingChoice, SpeakChoice, WhenChoice, wrongTimes, type Answers } from "./ReceptionistSetup";
import { SetupPage } from "./SetupPage";
import { SimPicker } from "./SimPicker";
import { Button, colors, Field, Must, Notice, Quiet, T, Waiting } from "./ui";

const STEPS = ["Use", "About you", "Knowledge Base", "Preferences", "Your phone"], TOPICS = CATEGORIES.map(([, title]) => title);
const TALKING = 2, PREFERENCES = 3, PHONE = 4; // Where these pages are.
const TEXT = [
  { art: require("../../assets/robot-out.png"), must: true, title: "Let’s Personalize Your AI", text: "Tell us how you want to use AskByCall. Your AI then asks callers the right questions." },
  { title: "Your Basic Information", text: "This helps your AI introduce itself and speak for you on calls." },
  { must: false, title: "Tell Your AI About You", text: "Just talk. Your AI writes it down, and you check it. You can also do this later." },
  { must: false, title: "Permissions & Preferences", text: "These settings suit most people. Change what you like, or just continue." },
  { title: "Connect Your Phone", text: "You keep your own number. Your AI takes the calls you miss." },
];
/** The same as a form, for people who like to write. */
const BY_HAND = [
  "Write what your AI may use on calls. Every box is optional.", "Your AI can tell callers when to reach you.", "Tell your AI what matters in a call.",
  "Your AI then knows who is who.", "Your AI gives these answers in your words.", "What your AI should know if something goes wrong.",
].map((text, i) => ({ tag: `Knowledge Base, ${i + 1} of ${CATEGORIES.length}`, title: TOPICS[i], text }));
const SETTING: Record<string, string> = { Answers: "When it answers", Asks: "What it asks", "May tell callers": "What it may tell callers", Reminders: "Reminders" };
/** A long list in short: the first two, and how many more. */
const inShort = (words: string, many: number) => (many > 3 ? `${words.split(", ").slice(0, 2).join(", ")} and ${many - 2} more` : words);
const BLUE = "#16429a"; // Dark enough to read on the waves.

const Wrong = ({ text }: { text: string }) => <View accessibilityRole="alert" accessibilityLiveRegion="polite"><T size="strong" color={colors.errorText}>{text}</T></View>;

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
  const [hand, setHand] = useState<number | null>(null); // The page of the form, when it is filled in by hand.
  const [open, setOpen] = useState<string | null>(null); // The setting that is being changed.
  const [side, setSide] = useState(0); // The next page comes from the right, an earlier one from the left.
  const [line, setLine] = useState<MyLine | null>(null);
  const [connected, setConnected] = useState(isConnected);
  const [voice, setVoice] = useState<AiVoice | null>(me?.ai_voice ?? null);
  const [sim, setSim] = useState<SimChoice | null>(() => (me?.sim ? { id: SimCalls?.chosenSim() ?? "", name: me.sim.name, phone: tenDigits(me.sim.phone) ?? "" } : null));
  const [simError, setSimError] = useState("");
  const [picking, setPicking] = useState(!me?.sim); // The SIM is not chosen yet, or is being changed.
  const [name, setName] = useState(me?.first_name ?? "");
  const [nameError, setNameError] = useState("");
  const [missing, setMissing] = useState<"kind" | "voice" | null>(null); // Shown in red after a tap on Continue.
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
  function go(to: number, form: number | null = null) {
    setNote("");
    known.setNote("");
    setSide(to < step || (to === step && (form ?? -1) < (hand ?? -1)) ? -1 : 1);
    setStep(to);
    setHand(form);
    setOpen(null);
    page.current?.scrollTo({ y: 0, animated: false });
  }
  /** What must be filled in is at the end of the page, and may be out of sight. */
  const showEnd = () => setTimeout(() => page.current?.scrollToEnd({ animated: true }), 120);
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
    if (!answers?.handling.person) { setMissing("kind"); page.current?.scrollTo({ y: 0 }); return; }
    void run(async () => { await keep(); go(1); });
  };
  const saveBasics = () => {
    const mine = name.replace(/\s+/g, " ").trim();
    if (!me || !answers) return;
    if (!mine) setNameError("Enter your name.");
    if (!voice) setMissing("voice");
    if (!mine) return page.current?.scrollTo({ y: 0 });
    if (!voice) return showEnd(); // The voices are at the end of the page.
    void run(async () => {
      await saveSettings(mine, me.language, voice);
      await keep();
      setMe({ ...me, first_name: mine, ai_voice: voice });
      go(TALKING);
    });
  };
  const savePreferences = () => {
    if (!answers) return;
    const wrong = wrongTimes(answers);
    if (wrong) return setNote(wrong);
    void run(async () => { await keep(); go(PHONE); });
  };
  const topic = hand === null ? undefined : CATEGORIES[hand][0];
  /** Saves all boxes and goes on, to the next page of the form or to the preferences. */
  const saveBoxes = (skip?: boolean) => void known.save().then((done) => { if (done) { if (hand !== null && !skip && hand + 1 < TOPICS.length) go(TALKING, hand + 1); else go(PREFERENCES); } });
  const back = () => (hand === null ? go(step - 1) : go(TALKING, hand ? hand - 1 : null));
  const keepSim = () => {
    if (!me || !sim) return;
    if (!tenDigits(sim.phone)) {
      setSimError("Enter a 10 digit mobile number.");
      showEnd();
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
  const change = (next: Answers) => { setNote(""); setMissing(null); setAnswers(next); };
  const wait = busy ? "Please wait" : "";
  const edit = answers && { value: answers, onChange: change };
  const loading = note ? <Button text="Try again" onPress={() => { setNote(""); load(); }} /> : <Waiting />;
  const asking = line?.state === "none";
  // A phone or a SIM plan that cannot do a step must not lock the person out of the app.
  const finishing = <Forward text={wait || "Finish"} arrow={false} disabled={busy} onPress={() => void finish()} />;
  const next = busy || !!known.busy || !answers ? undefined : step === TALKING ? () => saveBoxes() : step === PREFERENCES ? savePreferences : [saveKind, saveBasics][step];
  const later = <Quiet color={BLUE} text="Do this later" disabled={busy || allow.asking} onPress={() => void finish()} />;
  const [foot, under] = [
    () => [<Forward key="kind" text={wait || "Continue"} disabled={busy || !answers} onPress={saveKind} />],
    () => [<Forward key="basics" text={wait || "Continue"} disabled={busy || !answers} onPress={saveBasics} />],
    () => [
      // Talking is the main thing on that page, so skipping it is a quiet button.
      hand === null && !known.answered().length ? <Button key="later" text={known.busy ? "Please wait" : "Skip for now"} color={colors.white} on={colors.primary} disabled={!!known.busy || !known.all} onPress={() => saveBoxes()} />
        : <Forward key={`know${hand}`} text={known.busy ? "Please wait" : hand === null ? "Save and continue" : "Continue"} disabled={!!known.busy || !known.all} onPress={() => saveBoxes()} />,
      hand !== null && <Quiet key="skip" color={BLUE} text="Save and skip the rest" disabled={!!known.busy} onPress={() => saveBoxes(true)} />,
    ],
    () => [<Forward key="prefs" text={wait || "Continue"} disabled={busy || !answers} onPress={savePreferences} />],
    () => {
      if (!allowed) return [<Forward key="allow" text={allow.asking ? "Please wait" : allow.refused ? "Open settings" : "Allow"} arrow={false} disabled={allow.asking || !allow.has} onPress={() => void allow.ask()} />, microphone && later];
      if (picking) return [<Forward key="sim" text={wait || "Save"} arrow={false} disabled={!sim || busy} onPress={keepSim} />, later];
      if (connected || line?.state === "asked") return [finishing];
      return [asking ? <Forward key="ask" text={wait || "Ask for real calls"} arrow={false} disabled={busy} onPress={() => void run(async () => setLine(await askForNumber()))} /> : finishing, asking && later];
    },
  ][step]();

  return (
    <Modal animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => (step ? back() : BackHandler.exitApp())}>
      <SetupPage page={page} step={hand ?? step} names={hand === null ? STEPS : TOPICS} side={side} must={step === PHONE && microphone ? false : undefined} {...(hand === null ? TEXT[step] : BY_HAND[hand])} onBack={step && !known.busy ? back : undefined} onNext={next} onLeave={step ? undefined : askOut} note={<Notice text={note || (step === TALKING && known.note)} />} foot={foot} under={under}>
        {step === 0 && (edit ? <>{missing === "kind" && <Wrong text="Choose one to go on. You can change it later." />}<KindChoice {...edit} missing={missing === "kind"} /></> : loading)}
        {step === 1 && (!edit ? loading : (
          <>
            <Part icon="person" title="About you">
              <Field label="Your name" must error={nameError} autoComplete="name-given" maxLength={40} value={name} onChangeText={(to) => { setName(to); setNameError(""); }} />
              <View style={{ gap: 6 }}>
                <T size="strong">How your AI introduces you</T>
                <View style={{ padding: 14, borderRadius: 16, backgroundColor: colors.bg2 }}><T>{`Hello! I’m the AI assistant for ${name.trim() || "you"}. ${name.trim() || "The person you called"} is not available right now, so I will write down your message.`}</T></View>
                <T size="small" color={colors.text2}>It says this in the caller’s language. It always says that it is an AI.</T>
              </View>
            </Part>
            <SpeakChoice {...edit} />
            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Icon name="speaker" /><T size="heading" style={{ flex: 1 }}>Voice of your AI</T><Must yes /></View>
              <VoiceCards value={voice} missing={missing === "voice"} onChange={(to) => { setNote(""); setMissing(null); setVoice(to); }} />
              {missing === "voice" && <Wrong text="Choose a voice for your AI." />}
            </View>
          </>
        ))}
        {!!topic && (
          <>
            <Waits known={known} />
            <View style={box.card}><Topic category={topic} known={known} /></View>
            <T size="small" color={colors.text2}>Never write a password, OTP or bank detail.</T>
          </>
        )}
        {step === TALKING && hand === null && <Talk known={known} onHand={() => go(TALKING, 0)} toTop={() => page.current?.scrollTo({ y: 0 })} />}
        {step === PREFERENCES && (!edit ? loading : (
          <>
            {inWords(edit.value).filter(([key]) => key !== "Speaks").map(([key, words]) => (
              <View key={key} style={{ gap: 12 }}>
                <View style={[box.card, { flexDirection: "row", alignItems: "center", gap: 12 }]}>
                  <View style={{ flex: 1 }}><T size="small" color={colors.text2}>{SETTING[key]}</T><T size="strong">{key === "Asks" ? inShort(words, edit.value.handling.collect.length + (edit.value.handling.questions?.length ?? 0)) : words}</T></View>
                  <Quiet text={open === key ? "Close" : "Change"} label={`${open === key ? "Close" : "Change"} ${SETTING[key]}`} onPress={() => setOpen(open === key ? null : key)} />
                </View>
                {open === key && (key === "Answers" ? <WhenChoice {...edit} /> : key === "Asks" ? <AskChoice {...edit} /> : key === "May tell callers" ? <SharingChoice {...edit} />
                  : <AfterChoice {...edit}>{!!Ring && <Toggle text="Ring my phone with the result, inside the app" on={rings} onChange={(want) => void ringMe(want)} />}</AfterChoice>)}
              </View>
            ))}
            <T size="small" color={colors.text2}>The AI never pays, books or promises anything for you.</T>
          </>
        ))}
        {step === PHONE && (
          <>
            {!allowed ? <Needs cards needs={needs} {...allow} /> : <Done icon="shield" title="Phone permissions" text="All allowed" />}
            {allowed && (picking ? <SimPicker centered value={sim} error={simError} onChange={(next) => { if (next.id !== sim?.id) showEnd(); setSim(next); setSimError(""); }} />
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

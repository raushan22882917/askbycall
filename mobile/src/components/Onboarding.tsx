import * as SecureStore from "expo-secure-store";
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
import { box, Toggle } from "./Flow";
import { Icon, type IconName } from "./Icon";
import { Forward } from "./Intro";
import { CATEGORIES } from "@/lib/knowledge";
import { Interview, interviewText, useInterview } from "./Interview";
import { Topic, useKnowledge, Waits } from "./KnowledgeBase";
import { AfterPage, asAnswers, CollectPage, KindChoice, MainLanguage, MorePage, SharingChoice, StyleCards, WhenChoice, wrongTimes, type Answers } from "./ReceptionistSetup";
import { SetupPage } from "./SetupPage";
import { SimPicker } from "./SimPicker";
import { Button, colors, Field, Notice, Quiet, T, Waiting } from "./ui";

const TOPICS = CATEGORIES.map(([, title]) => title);
/** One question on each page. Every page is saved before the next one comes. */
const PAGES = [
  { id: "language", must: true, title: "Which language do you speak best?", text: "Your AI asks its questions in this language, and you answer in it. It also speaks it first on calls." },
  { id: "kind", must: true, title: "What will you use AskByCall for?", text: "Your AI then asks callers the right questions." },
  { id: "name", must: true, title: "What is your name?", text: "Your AI says this name to callers." },
  { id: "voice", must: true, title: "Which voice should your AI have?", text: "Tap a voice to hear it." },
  { id: "style", must: false, title: "How should your AI speak?", text: "It changes to the caller’s language by itself." },
  { id: "talk", title: "", text: "" }, // The AI asks its own questions here. The words come from interviewText.
  { id: "when", must: false, title: "When should your AI answer?", text: "Your phone decides which calls reach the AI." },
  { id: "collect", must: false, title: "What should your AI ask callers?", text: "These suit most people. Switch off what you do not need." },
  { id: "more", must: false, title: "Should it ask anything else?", text: "Choose from these, or write your own question." },
  { id: "share", must: false, title: "Who may hear about you?", text: "This is about what you told your AI. You can change it at any time." },
  { id: "after", must: false, title: "What should happen after a call?", text: "Your AI always writes a summary for you." },
  { id: "phone", title: "Connect Your Phone", text: "You keep your own number. Your AI takes the calls you miss." },
] as const;
type PageId = (typeof PAGES)[number]["id"];
const at = (id: PageId) => PAGES.findIndex((one) => one.id === id);
const TALKING = at("talk"), PHONE = at("phone");
/** The same as a form, for people who like to write. */
const BY_HAND = [
  "Write what your AI may use on calls. Every box is optional.", "Your AI can tell callers when to reach you.", "Tell your AI what matters in a call.",
  "Your AI then knows who is who.", "Your AI gives these answers in your words.", "What your AI should know if something goes wrong.",
].map((text, i) => ({ tag: `Knowledge Base, ${i + 1} of ${CATEGORIES.length}`, title: TOPICS[i], text }));
const BLUE = "#16429a"; // Dark enough to read on the waves.

/** Where this person stopped, so closing the app loses nothing. It is only a page name. */
const PLACE = "setup-page";
const stoppedAt = (id?: string) => { try { const [who, page] = (SecureStore.getItem(PLACE) ?? "").split(":"); return who === id ? Math.max(0, PAGES.findIndex((one) => one.id === page)) : 0; } catch { return 0; } };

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
  const [step, setStep] = useState(() => stoppedAt(me?.id));
  const [hand, setHand] = useState<number | null>(null); // The page of the form, when it is filled in by hand.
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
  const talk = useInterview(known, voice, answers?.language ?? "hi");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(() => {
    const failed = (error: unknown) => setNote(explain(error).message);
    getReceptionist().then((found) => setLine(found.line)).catch(failed);
    getOverview().then((found) => setAnswers((now) => now ?? asAnswers(found.settings))).catch(failed);
  }, []);
  useEffect(load, [load]);
  function go(to: number, form: number | null = null) {
    talk.stop();
    setNote("");
    known.setNote("");
    setSide(to < step || (to === step && (form ?? -1) < (hand ?? -1)) ? -1 : 1);
    setStep(to);
    if (me) void SecureStore.setItemAsync(PLACE, `${me.id}:${PAGES[to].id}`).catch(() => {});
    setHand(form);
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
  /** Checks the answer on this page, saves it and goes on. */
  const save = () => {
    if (!me || !answers) return;
    const { id } = PAGES[step], mine = name.replace(/\s+/g, " ").trim();
    if (id === "kind" && !answers.handling.person) { setMissing("kind"); return page.current?.scrollTo({ y: 0 }); }
    if (id === "name" && !mine) return setNameError("Enter your name.");
    if (id === "voice" && !voice) return setMissing("voice");
    const wrong = id === "when" && wrongTimes(answers);
    if (wrong) return setNote(wrong);
    void run(async () => {
      if (id === "name" || id === "voice") {
        await saveSettings(mine || me.first_name, me.language, voice ?? undefined);
        setMe({ ...me, first_name: mine || me.first_name, ai_voice: voice });
      } else await keep();
      go(step + 1);
    });
  };
  const topic = hand === null ? undefined : CATEGORIES[hand][0];
  /** Saves all boxes and goes on, to the next page of the form or to the preferences. */
  const saveBoxes = (skip?: boolean) => void known.save().then((done) => { if (done) { if (hand !== null && !skip && hand + 1 < TOPICS.length) go(TALKING, hand + 1); else go(TALKING + 1); } });
  const talking = step === TALKING && hand === null;
  /** The questions are pages of their own: they come in from the side and start at the top. */
  const turn = (to: 1 | -1, work: () => void) => { setSide(to); work(); page.current?.scrollTo({ y: 0, animated: false }); };
  const back = () => (talking && talk.stage !== "start" ? turn(-1, talk.back) : hand === null ? go(step - 1) : go(TALKING, hand ? hand - 1 : null));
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
    await SecureStore.deleteItemAsync(PLACE).catch(() => {});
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
  const next = busy || !!known.busy || !answers ? undefined : talking && talk.stage === "start" ? undefined : talking && talk.now ? (talk.busy ? undefined : () => turn(1, () => void talk.next())) : step === TALKING ? () => saveBoxes() : step === PHONE ? undefined : save;
  const later = <Quiet color={BLUE} text="Do this later" disabled={busy || allow.asking} onPress={() => void finish()} />;
  const talkFoot = () => {
      const wait = known.busy ? "Please wait" : "", off = talk.busy || !known.all;
      if (hand !== null) return [<Forward key={`know${hand}`} text={wait || "Continue"} disabled={off} onPress={() => saveBoxes()} />, <Quiet key="skip" color={BLUE} text="Save and skip the rest" disabled={off} onPress={() => saveBoxes(true)} />];
      const { words } = talk, hold = known.busy ? words.wait : "";
      if (talk.stage === "start") return [<Forward key="start" text={hold || words.start} disabled={off} onPress={() => turn(1, () => void talk.start(false))} />, <Quiet key="later" color={BLUE} text={words.later} disabled={off} onPress={() => go(TALKING + 1)} />];
      if (!talk.now) return [<Forward key="check" text={hold || words.continue} disabled={off} onPress={() => saveBoxes()} />];
      const next = () => turn(1, () => void talk.next());
      return [
        talk.answered ? <Forward key="right" text={hold || words.right} disabled={off} onPress={next} /> : <Button key="pass" text={hold || words.skip} color={colors.white} on={colors.primary} disabled={off} onPress={next} />,
        <Quiet key="rest" color={BLUE} text={words.rest} disabled={off} onPress={() => turn(1, talk.skipAll)} />,
      ];
  };
  const phoneFoot = () => {
      if (!allowed) return [<Forward key="allow" text={allow.asking ? "Please wait" : allow.refused ? "Open settings" : "Allow"} arrow={false} disabled={allow.asking || !allow.has} onPress={() => void allow.ask()} />, microphone && later];
      if (picking) return [<Forward key="sim" text={wait || "Save"} arrow={false} disabled={!sim || busy} onPress={keepSim} />, later];
      if (connected || line?.state === "asked") return [finishing];
      return [asking ? <Forward key="ask" text={wait || "Ask for real calls"} arrow={false} disabled={busy} onPress={() => void run(async () => setLine(await askForNumber()))} /> : finishing, asking && later];
  };
  const [foot, under] = step === TALKING ? talkFoot() : step === PHONE ? phoneFoot() : [
    <Forward key={PAGES[step].id} text={wait || "Continue"} disabled={busy || !answers} onPress={save} />,
    // The next pages have answers that suit most people, so they can be passed at once.
    PAGES[step].id === "when" && <Quiet key="usual" color={BLUE} text="Use the usual settings" disabled={busy || !answers} onPress={() => void run(async () => { await keep(); go(PHONE); })} />,
  ];
  const { id: here, ...words } = PAGES[step];

  return (
    <Modal animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => (step ? back() : BackHandler.exitApp())}>
      <SetupPage page={page} step={hand ?? (talking && talk.now ? talk.at : step)} names={hand !== null ? TOPICS : talking && talk.now ? talk.list.map((one) => one.label) : PAGES.map((one) => one.title || "About you")} side={side} must={step === PHONE && microphone ? false : undefined} {...(talking ? interviewText(talk) : hand === null ? words : BY_HAND[hand])} onBack={step && !known.busy ? back : undefined} onNext={next} onLeave={step ? undefined : askOut} note={<Notice text={note || (step === TALKING && known.note)} />} foot={foot} under={under}>
        {!talking && step < PHONE && step !== TALKING && !edit && loading}
        {edit && here === "language" && <MainLanguage {...edit} bare />}
        {edit && here === "kind" && <>{missing === "kind" && <Wrong text="Choose one to go on. You can change it later." />}<KindChoice {...edit} missing={missing === "kind"} /></>}
        {edit && here === "name" && (
          <>
            <Field label="Your name" error={nameError} autoComplete="name-given" returnKeyType="done" maxLength={40} value={name} onChangeText={(to) => { setName(to); setNameError(""); }} onSubmitEditing={save} />
            <View style={[box.card, { gap: 8 }]}>
              <T size="strong">How your AI introduces you</T>
              <T>{`Hello! I’m the AI assistant for ${name.trim() || "you"}.`}</T>
              <T size="small" color={colors.text2}>It always says that it is an AI.</T>
            </View>
          </>
        )}
        {edit && here === "voice" && <><VoiceCards value={voice} missing={missing === "voice"} onChange={(to) => { setNote(""); setMissing(null); setVoice(to); }} />{missing === "voice" && <Wrong text="Choose a voice for your AI." />}</>}
        {edit && here === "style" && <StyleCards {...edit} />}
        {edit && here === "when" && <WhenChoice {...edit} bare />}
        {edit && here === "collect" && <CollectPage {...edit} />}
        {edit && here === "more" && <MorePage {...edit} />}
        {edit && here === "share" && <SharingChoice {...edit} bare />}
        {edit && here === "after" && <><AfterPage {...edit}>{!!Ring && <Toggle text="Ring my phone with the result, inside the app" on={rings} onChange={(want) => void ringMe(want)} />}</AfterPage><T size="small" color={colors.text2}>The AI never pays, books or promises anything for you.</T></>}
        {!!topic && (
          <>
            <Waits known={known} />
            <View style={box.card}><Topic category={topic} known={known} /></View>
            <T size="small" color={colors.text2}>Never write a password, OTP or bank detail.</T>
          </>
        )}
        {talking && <Interview talk={talk} known={known} onHand={() => go(TALKING, 0)} />}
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

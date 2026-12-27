import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, BackHandler, Image, View, type ScrollViewInstance } from "react-native";
import { Back, Trouble } from "@/components/Assistant";
import { inWords, QuestionList, SOON, Speaks, TASK_STEPS, When, Who, type Details } from "@/components/CallDetails";
import { box, Flow, Part, Steps, Toggle } from "@/components/Flow";
import { Icon, type IconName } from "@/components/Icon";
import { LiveCall } from "@/components/LiveCall";
import { Forward } from "@/components/Intro";
import { ResultCard } from "@/components/ResultCard";
import { Button, colors, Field, Notice, Page, Quiet, Rule, T, Waiting } from "@/components/ui";
import Ring from "../../../../modules/ring";
import { explain, Problem } from "@/lib/api";
import { approveTask, askRealCall, cancelTask, getCalling, getRealCall, getOverview, getTask, LANGUAGES, runTask, stopRealCall, type Action, type RealCall, type Plan, type TaskDetail, type Waiting as Result } from "@/lib/assistant";
import { letItRing } from "@/lib/ring";
import { MOST_LINES, readRequest, timeOf } from "@/lib/tasks";
import { useAssistantCall } from "@/lib/useAssistantCall";

const ACTIONS: [Action, string][] = [["book", "Book or order"], ["change", "Change a booking"], ["cancel", "Cancel a booking"]];

const STATES: Partial<Record<RealCall["state"], [IconName, string]>> = { waiting: ["clock", "Call is set"], calling: ["call", "Calling now"], done: ["check", "Call finished"], failed: ["missed", "The call did not start"] };

export default function Task() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(1); // The details were just written, so the script is first.
  const [away, setAway] = useState<"" | "ring" | "home">(""); // The AI makes the call alone.
  const [result, setResult] = useState<Result | null>(null);
  const [open, setOpen] = useState(false); // The AI can ring real phones.
  const [real, setReal] = useState<RealCall | null>(null);
  const page = useRef<ScrollViewInstance>(null);
  const call = useAssistantCall(useCallback((talk: string) => router.replace({ pathname: "/assistant/details/[id]", params: { id: talk } }), []));

  useEffect(() => {
    getTask(id).then((found) => {
      setTask(found);
      const { questions } = readRequest(found.request);
      // Until it is approved, the person's own questions count, not the AI's version of them.
      setPlan(found.status === "draft" && questions.length ? { ...found.plan, questions } : found.plan);
    }).catch((error) => setProblem(explain(error)));
  }, [id]);

  useEffect(() => { void getCalling().then(async ({ on }) => { setOpen(on); if (on) setReal(await getRealCall(id).catch(() => null)); }); }, [id]);
  // A real call moves on by itself, so its card does too.
  const moving = real?.state === "waiting" || real?.state === "calling";
  useEffect(() => {
    if (!moving) return;
    const look = setInterval(() => void getRealCall(id).then(setReal).catch(() => {}), 8000);
    return () => clearInterval(look);
  }, [moving, id]);

  // The ring can be missed, so this page also looks for the result.
  const contact = plan?.contact;
  useEffect(() => {
    if (!away || result) return;
    const look = setInterval(() => void getOverview().then(({ callback }) => { if (callback?.kind === "outgoing" && callback.contact === contact) setResult(callback); }).catch(() => {}), 8000);
    return () => clearInterval(look);
  }, [away, result, contact]);

  const idle = call.phase === "idle";
  // The Android back button goes one step back first.
  useEffect(() => {
    if (!idle || !step || !task) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => { setStep(step - 1); return true; });
    return () => back.remove();
  }, [idle, step, task]);

  if (!idle) return <LiveCall call={call} kind="outgoing" who={plan?.contact ?? "The other person"} phone={plan?.phone} about={plan?.purpose ?? ""} />;
  if (!task || !plan) return <Page><Back />{problem ? <Notice text={problem.message} /> : <Waiting />}</Page>;

  if (away)
    return (
      <Flow title={result ? "Your AI is done" : "Your AI is on it"} foot={<Forward text="Go to Home" arrow={false} onPress={() => router.replace("/")} />}>
        <View style={{ alignItems: "center", gap: 12, paddingTop: 24 }}>
          <Image source={require("../../../../assets/robot-round.png")} style={{ width: 148, height: 148, borderRadius: 74, borderWidth: 3, borderColor: colors.white }} accessible={false} />
          {!result && <>
            <T size="title" style={{ textAlign: "center" }}>{away === "ring" ? "Put your phone down" : "You can leave now"}</T>
            <T color={colors.text2} style={{ textAlign: "center" }}>{away === "ring" ? `Your AI talks to ${plan.contact} now. Your phone rings when it is done, and you tell it what to do next.` : `Your AI talks to ${plan.contact} now. The result waits on the home page.`}</T>
          </>}
        </View>
        {result && <ResultCard waiting={result} />}
        <View style={[box.card, { flexDirection: "row", gap: 12 }]}><Icon name="info" /><T style={{ flex: 1 }}>This is a test. A second AI plays {plan.contact}, so nothing real is booked.</T></View>
        {!result && away === "ring" && Ring && !Ring.canFill() && (
          <View style={[box.card, { gap: 12 }]}><T>Your phone may not show the ringing screen while it is locked.</T><Button text="Allow it" onPress={() => Ring?.askFill()} /></View>
        )}
        {away === "home" && Ring && <Notice text="Notifications are off for AskByCall, so your phone cannot ring." />}
      </Flow>
    );

  const set = (part: Partial<Plan>) => setPlan({ ...plan, ...part });
  const change = (part: Partial<Details>) => set(part as Partial<Plan>);
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));
  function go(to: number) {
    if (to < 0) return leave();
    setStep(to);
    page.current?.scrollTo({ y: 0, animated: false });
  }
  async function next() {
    setProblem(null);
    // A question that was typed but not added counts too.
    const last = draft.replace(/\s+/g, " ").trim();
    const questions = last && !plan!.questions.includes(last) ? [...plan!.questions, last].slice(0, MOST_LINES) : plan!.questions;
    if (last) { set({ questions }); setDraft(""); }
    if (step === 0 && !plan!.contact.trim()) return setProblem(new Problem("", { contact: "Write who the AI calls" }));
    const missing = { ...(!plan!.purpose.trim() && { purpose: "Write why the AI calls" }), ...(!questions.some((line) => line.trim()) && { questions: "Write at least one question" }) };
    if (step === 1 && Object.keys(missing).length) return setProblem(new Problem("", missing));
    if (step < 2) return go(step + 1);
    setBusy(true);
    try {
      await approveTask(id, plan!);
      call.start("outgoing", id);
    } catch (error) {
      const found = explain(error);
      setProblem(found);
      if (found.fields.phone || found.fields.contact) go(0);
      else if (Object.keys(found.fields).length) go(1);
    }
    setBusy(false);
  }
  async function alone() {
    setBusy(true);
    setProblem(null);
    try {
      const rings = await letItRing().catch(() => false); // Without it the result still waits on the home page.
      await runTask(id, plan!);
      if (rings) Ring?.watch();
      setAway(rings ? "ring" : "home");
    } catch (error) {
      setProblem(explain(error));
    }
    setBusy(false);
  }
  function askReal() {
    setProblem(null);
    const time = timeOf(plan!.when);
    if (!plan!.phone) { go(0); return setProblem(new Problem("", { phone: "Add the number to call" })); }
    if (!time) { go(0); return setProblem(new Problem("Choose the time again.")); }
    Alert.alert(`${time === "now" ? "Call" : "Schedule a call to"} ${plan!.contact}?`, `The AI rings ${plan!.phone} ${time === "now" ? "now" : `on ${plan!.when}`}. It says that it is an AI calling for you. The call is paid from your wallet.`, [
      { text: "Not now", style: "cancel" },
      { text: time === "now" ? "Call" : "Schedule", onPress: () => { setBusy(true); askRealCall(id, plan!, time === "now" ? null : time.toISOString()).then(setReal).catch((error) => setProblem(explain(error))).finally(() => setBusy(false)); } },
    ], { cancelable: true });
  }
  const stop = () => { setBusy(true); stopRealCall(id).then(setReal).catch((error) => setProblem(explain(error))).finally(() => setBusy(false)); };
  const askCancel = () =>
    Alert.alert("Delete this task?", "The AI will not make the call. The plan is removed.", [
      { text: "Keep it", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => cancelTask(id).then(() => router.back()).catch((error) => setProblem(explain(error))) },
    ]);
  const wrong = problem?.fields ?? {};
  const type = (key: "purpose" | "limits" | "share") => (text: string) => setPlan((now) => now && { ...now, [key]: text });
  const questions = plan.questions.filter((line) => line.trim());

  return (
    <Flow page={page} title={["Task", "Script", "Review"][step]} onBack={() => go(step - 1)} side={<Quiet text="Delete" label="Delete this task" color={colors.errorText} onPress={askCancel} style={{ paddingHorizontal: 0 }} />}
      foot={step < 2 ? <Forward text="Next" arrow={false} onPress={next} /> : moving ? <><Notice text={problem?.message} /><Forward text="Go to Tasks" arrow={false} onPress={() => router.replace("/tasks")} /></> : open ? (
        <>
          <Notice text={problem?.message} />
          <Forward text={busy ? "Starting" : plan.when ? "Schedule Call" : "Call Now"} icon={plan.when ? "calendar" : "call"} arrow={false} disabled={busy} onPress={askReal} />
          <Quiet text="Test it first" disabled={busy} onPress={() => void alone()} />
        </>
      ) : (
        <>
          <Notice text={problem?.message} />
          <Forward text={busy ? "Starting" : "Do It and Ring Me"} icon="bell" arrow={false} disabled={busy} onPress={() => void alone()} />
          <Quiet text={`I play ${plan.contact} myself`} disabled={busy} onPress={next} />
          <T size="small" color={colors.text2} style={{ textAlign: "center" }}>A test: a second AI plays the other side.</T>
        </>
      )}>
      <Steps names={TASK_STEPS} at={step} />

      {step === 0 && (
        <>
          <View style={{ gap: 4 }}><T size="strong">Your request</T><T color={colors.text2}>{readRequest(task.request).about || task.request}</T></View>
          <Who value={plan} onChange={change} errors={wrong} />
          <When value={plan} onChange={change} />
          <Speaks value={plan} onChange={change} />
        </>
      )}

      {step === 1 && (
        <>
          <Part icon="chat" title="What the AI says">
            <Field label="Why it calls" error={wrong.purpose} value={plan.purpose} maxLength={300} multiline onChangeText={type("purpose")} />
            <QuestionList value={plan.questions} onChange={(questions) => set({ questions })} error={wrong.questions} draft={draft} onDraft={setDraft} />
          </Part>
          <Part icon="ban" title="Its limits">
            <Field label="It must not cross" hint="Days, times or prices" value={plan.limits} maxLength={300} multiline onChangeText={type("limits")} />
            <Field label="It may share" hint="Anything not written here stays private" value={plan.share} maxLength={300} multiline onChangeText={type("share")} />
          </Part>
          <Part icon="bolt" title="What it may do for you">
            <View>{ACTIONS.map(([action, text]) => <Toggle key={action} text={text} on={plan.allowed.includes(action)} onChange={(on) => set({ allowed: on ? [...plan.allowed, action] : plan.allowed.filter((one) => one !== action) })} />)}</View>
            <T size="small" color={colors.text2}>If off, it asks you first. It never pays or shares an OTP.</T>
          </Part>
        </>
      )}

      {step === 2 && (
        <>
          {real && STATES[real.state] && (
            <View accessibilityLiveRegion="polite" style={[box.card, { flexDirection: "row", alignItems: "center", gap: 12 }]}>
              <View style={box.badge}><Icon name={STATES[real.state]![0]} /></View>
              <View style={{ flex: 1 }}><T size="strong">{STATES[real.state]![1]}</T><T size="small" color={colors.text2}>{real.state === "failed" ? "Check the number and try again" : inWords(new Date(real.due_at))}</T></View>
              {real.state === "waiting" && <Quiet text="Stop" label="Stop this call" color={colors.errorText} disabled={busy} onPress={stop} />}
            </View>
          )}
          <Part icon="clip" title="Your call">
            <View>
              <Row icon="note" name="Task" value={plan.purpose} first />
              <Row icon="call" name="Call to" value={[plan.contact, plan.phone].filter(Boolean).join("\n")} />
              <Row icon="translate" name="Language" value={LANGUAGES.find(([key]) => key === plan.language)?.[1] ?? "Hindi"} />
              <Row icon="clock" name="Call time" value={plan.when || SOON} />
              <Row icon="ban" name="Limits" value={plan.limits || "None"} />
              <Row icon="check" name="It may" value={["Ask questions", ...ACTIONS.filter(([action]) => plan.allowed.includes(action)).map(([, text]) => text)].join("\n")} />
            </View>
          </Part>
          <Part icon="chat" title="Questions">
            {questions.map((question, i) => (
              <View key={i} accessible style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View style={[box.badge, { width: 32, height: 32 }]}><T size="strong" maxFontSizeMultiplier={1.1} color={colors.primary}>{i + 1}</T></View>
                <T style={{ flex: 1 }}>{question}</T>
              </View>
            ))}
          </Part>
          <T size="small" color={colors.text2}>The AI says it is an AI. Only the words are saved, not the sound.</T>
          <Trouble problem={call.problem} />
        </>
      )}
      {step < 2 && <Notice text={problem?.message} />}
    </Flow>
  );
}

const Row = ({ icon, name, value, first }: { icon: IconName; name: string; value: string; first?: boolean }) => (
  <>
    {!first && <Rule />}
    <View accessible style={{ flexDirection: "row", gap: 10, paddingVertical: 12 }}>
      <Icon name={icon} size={22} />
      <T size="strong" maxFontSizeMultiplier={1.2} style={{ width: 84 }}>{name}</T>
      <T style={{ flex: 1 }}>{value}</T>
    </View>
  </>
);

import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, Switch, View } from "react-native";
import { Back, Choice, LiveTalk, Trouble } from "@/components/Assistant";
import { Button, colors, Field, Notice, Page, Quiet, Rule, T, Waiting } from "@/components/ui";
import { explain, type Problem } from "@/lib/api";
import { approveTask, cancelTask, getTask, type Action, type Plan, type TaskDetail } from "@/lib/assistant";
import { useAssistantCall } from "@/lib/useAssistantCall";

const FIELDS: { key: "contact" | "phone" | "purpose" | "when" | "limits" | "share"; label: string; max: number; hint?: string; long?: boolean }[] = [
  { key: "contact", label: "Who to call", max: 80 },
  { key: "phone", label: "Phone number", max: 20, hint: "Not needed for a test. No real phone rings yet" },
  { key: "purpose", label: "Why the AI calls", max: 300, long: true },
  { key: "when", label: "When to call", max: 100, hint: "Leave empty for any time" },
  { key: "limits", label: "Limits the AI must not cross", max: 300, long: true, hint: "Days, times or prices" },
  { key: "share", label: "What the AI may share", max: 300, long: true, hint: "Anything not written here stays private" },
];
const ACTIONS: [Action, string][] = [["book", "Book or order"], ["change", "Change a booking"], ["cancel", "Cancel a booking"]];

export default function Task() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const call = useAssistantCall(useCallback((talk: string) => router.replace({ pathname: "/assistant/talk/[id]", params: { id: talk } }), []));

  useEffect(() => {
    getTask(id).then((found) => {
      setTask(found);
      setPlan(found.plan);
    }).catch((error) => setProblem(explain(error)));
  }, [id]);

  if (call.phase !== "idle") return <LiveTalk call={call} you={plan?.contact ?? "the other person"} />;
  if (!task || !plan) return <Page><Back />{problem ? <Notice text={problem.message} /> : <Waiting />}</Page>;

  const set = (part: Partial<Plan>) => setPlan({ ...plan, ...part });
  async function approve() {
    setBusy(true);
    setProblem(null);
    try {
      await approveTask(id, plan!);
      call.start("outgoing", id);
    } catch (error) {
      setProblem(explain(error));
    }
    setBusy(false);
  }
  const askCancel = () =>
    Alert.alert("Cancel this call?", "The AI will not make it. The plan is removed.", [
      { text: "Keep it", style: "cancel" },
      { text: "Cancel call", style: "destructive", onPress: () => cancelTask(id).then(() => router.back()).catch((error) => setProblem(explain(error))) },
    ]);
  const wrong = problem?.fields ?? {};
  const field = ({ key, label, max, hint, long }: (typeof FIELDS)[number]) => (
    <Field key={key} label={label} hint={hint} error={wrong[key]} value={plan[key]} maxLength={max} multiline={long} onChangeText={(text) => setPlan((now) => now && { ...now, [key]: text })} />
  );

  return (
    <Page>
      <Back><Quiet text="Cancel call" color={colors.errorText} onPress={askCancel} style={{ paddingHorizontal: 0 }} /></Back>
      <T size="title">Check the plan</T>
      <T color={colors.text2}>{task.request}</T>
      {FIELDS.slice(0, 3).map(field)}
      <Field label="Questions, one on each line" error={wrong.questions} value={plan.questions.join("\n")} maxLength={1000} multiline onChangeText={(text) => setPlan((now) => now && { ...now, questions: text.split("\n") })} />
      <Choice label="First language" value={plan.language} onChange={(language) => set({ language })} options={[["hi", "Hindi"], ["en", "English"]]} />
      {FIELDS.slice(3).map(field)}
      <View>
        <T size="heading">What the AI may do for you</T>
        <T color={colors.text2} style={{ marginBottom: 8 }}>It may always ask questions. If a switch is off, it says it must ask you first.</T>
        {ACTIONS.map(([action, text]) => (
          <View key={action}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 60 }}>
              <T>{text}</T>
              <Switch accessibilityLabel={text} trackColor={{ true: colors.primary, false: colors.border }} value={plan.allowed.includes(action)}
                onValueChange={(on) => set({ allowed: on ? [...plan.allowed, action] : plan.allowed.filter((one) => one !== action) })} />
            </View>
            <Rule />
          </View>
        ))}
        <View style={{ minHeight: 60, justifyContent: "center" }}><T color={colors.text2}>Paying, and sharing OTPs or card details, is never allowed.</T></View>
      </View>
      <View style={{ gap: 8 }}>
        <T size="heading">You play {plan.contact || "the other person"}</T>
        <T>No real phone rings yet. The AI talks to you as if it had called. Only the words are saved, not the sound.</T>
      </View>
      <Notice text={problem?.message || (Object.keys(wrong).length > 0 && "Please fill in the marked fields.")} />
      <Trouble problem={call.problem} />
      <Button text={busy ? "Starting" : "Approve and start"} disabled={busy} onPress={approve} />
    </Page>
  );
}

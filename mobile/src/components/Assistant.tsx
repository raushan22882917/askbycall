import { router, Stack } from "expo-router";
import { useEffect, useState } from "react";
import { BackHandler, Linking, Pressable, View } from "react-native";
import { LANGUAGES, moment, setReminder, day, type IncomingReport, type Language, type OutgoingReport, type Overview, type Reminder, type SessionDetail, type SessionRow } from "@/lib/assistant";
import type { useAssistantCall } from "@/lib/useAssistantCall";
import type { Problem } from "@/lib/api";
import { LiveCard } from "./LiveCard";
import { Talk } from "./Result";
import { colors, Dot, Field, Notice, Page, Quiet, Rule, T, Waiting } from "./ui";

export const Back = ({ children }: { children?: React.ReactNode }) => (
  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
    <Quiet text="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={{ paddingHorizontal: 0 }} />
    {children}
  </View>
);

export function Trouble({ problem }: { problem: Problem | null }) {
  return (
    <>
      <Notice text={problem?.message} />
      {problem?.fields.microphone && <Quiet text="Open settings" onPress={() => Linking.openSettings()} />}
    </>
  );
}

const STATES = { connecting: "Connecting", listening: "Listening to you", thinking: "Thinking", speaking: "AI is speaking", idle: "", reporting: "" };

/** The running talk. `you` is who the person plays in this test. */
export function LiveTalk({ call, you }: { call: ReturnType<typeof useAssistantCall>; you: string }) {
  const [text, setText] = useState("");
  const [sent, setSent] = useState(0);
  const { live, end } = call;
  // The Android back button ends a live call first, so it is never left running unseen.
  useEffect(() => {
    if (!live) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => (end(), true));
    return () => back.remove();
  }, [live, end]);

  if (call.phase === "reporting") return <Page><Stack.Screen options={{ gestureEnabled: false }} /><T size="title">Writing the report</T><T color={colors.text2}>Checking every detail against the words of the call.</T><Waiting /><Talk lines={call.lines} place={you} /></Page>;
  return (
    <Page>
      <Stack.Screen options={{ gestureEnabled: false }} />
      <LiveCard who={`You are ${you}`} state={STATES[call.phase]} seconds={call.seconds} levels={call.levels} onEnd={end} />
      <Notice text={call.problem?.message} />
      <View style={{ gap: 8 }}>
        <Field key={sent} label="Speak, or type your answer" value={text} onChangeText={setText} maxLength={500} returnKeyType="send"
          onSubmitEditing={({ nativeEvent }) => { if (nativeEvent.text.trim()) { call.type(nativeEvent.text); setText(""); setSent(sent + 1); } }} />
      </View>
      <Talk lines={[...call.lines].reverse()} place={you} />
    </Page>
  );
}

const Row = ({ name, value }: { name: string; value: string | null | undefined }) =>
  value ? (
    <View style={{ gap: 12 }}>
      <Rule />
      <View style={{ flexDirection: "row", gap: 12 }}><T color={colors.text2} style={{ width: 104 }}>{name}</T><T selectable style={{ flex: 1 }}>{value}</T></View>
    </View>
  ) : null;

const Card = ({ children }: { children: React.ReactNode }) => <View style={{ padding: 20, gap: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.card }}>{children}</View>;
const Doubt = ({ check }: { check: string[] }) => (check.length ? <Notice text="Some details could not be matched to the words of the call. Please check them below." /> : null);
const Mark = ({ color, text }: { color: string; text: string }) => <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Dot size={12} color={color} /><T size="strong">{text}</T></View>;

export const URGENCY = { urgent: ["Urgent", colors.error], soon: ["Soon", colors.warning], normal: ["Not urgent", colors.success] } as const;
export const STATUS = { done: ["All answered", colors.success], partly: ["Partly answered", colors.warning], not_done: ["Not answered", colors.error], no_answer: ["No answer", colors.error] } as const;

export function IncomingCard({ report: r }: { report: IncomingReport }) {
  return (
    <Card>
      <Mark color={URGENCY[r.urgency][1]} text={URGENCY[r.urgency][0]} />
      <T size="heading">{r.summary}</T>
      <Doubt check={r.check} />
      <Row name="Caller" value={r.caller_name} />
      <Row name="From" value={r.organization} />
      <Row name="Number" value={r.caller_phone} />
      <Row name="Reason" value={r.reason} />
      <Row name="Message" value={r.message} />
      <Row name="When" value={r.when} />
      <Row name="Amount" value={r.amount} />
      <Row name="They will" value={r.commitment} />
    </Card>
  );
}

const DID = { book: "Booked, in their words", change: "Changed, in their words", cancel: "Cancelled, in their words" };

export function OutgoingCard({ report: r, lines }: { report: OutgoingReport; lines: SessionDetail["lines"] }) {
  const meaning = (words: string) => lines.find((line) => line.content === words)?.translation;
  return (
    <Card>
      <Mark color={STATUS[r.status][1]} text={STATUS[r.status][0]} />
      <T size="heading">{r.summary}</T>
      <Doubt check={r.check} />
      <View style={{ gap: 4, padding: 16, borderRadius: 8, backgroundColor: colors.bg2 }}>
        <T size="strong">{r.agreed ? DID[r.agreed.action] : "Nothing was booked or changed"}</T>
        <T color={colors.text2}>{r.agreed ? r.agreed.words : r.status === "no_answer" ? "Nobody spoke." : "The AI only asked questions."}</T>
        {r.agreed && meaning(r.agreed.words) && <T>{meaning(r.agreed.words)}</T>}
      </View>
      {r.answers.map(({ question, answer, words }, i) => (
        <View key={i} style={{ gap: 4 }}>
          <Rule />
          <T color={colors.text2} style={{ marginTop: 8 }}>{question}</T>
          <T size="strong" color={answer ? colors.text : colors.errorText}>{answer ?? "Not answered"}</T>
          {words && <T size="small" color={colors.muted}>They said: {words}</T>}
          {words && meaning(words) && <T size="small" color={colors.muted}>It means: {meaning(words)}</T>}
        </View>
      ))}
      <Row name="Available" value={r.availability} />
      <Row name="When" value={r.when} />
      <Row name="Price" value={r.price} />
      <Row name="Also said" value={r.extra} />
      <Row name="You decide" value={r.needs_you} />
      <Row name="Next step" value={r.next} />
      <Row name="Follow up" value={r.follow_up_date && day(r.follow_up_date)} />
    </Card>
  );
}

export function Reminders({ list, open }: { list: (Pick<Reminder, "id" | "content" | "due_on"> & { late?: boolean | null; done?: boolean; session_id?: string })[]; open?: boolean }) {
  const [changed, setChanged] = useState<Record<string, boolean>>({});
  return (
    <View>
      {list.map((item) => {
        const done = changed[item.id] ?? item.done ?? false;
        const set = () => {
          setChanged({ ...changed, [item.id]: !done });
          setReminder(item.id, !done).catch(() => setChanged((all) => ({ ...all, [item.id]: done })));
        };
        return (
          <View key={item.id}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={item.content} onPress={set} hitSlop={4} style={{ width: 44, height: 56, justifyContent: "center" }}>
                <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: colors.primary, alignItems: "center", justifyContent: "center", backgroundColor: done ? colors.primary : colors.input }}>
                  {done && <T size="small" color={colors.white} style={{ lineHeight: 20 }}>✓</T>}
                </View>
              </Pressable>
              <Pressable disabled={!open || !item.session_id} onPress={() => router.push({ pathname: "/assistant/talk/[id]", params: { id: item.session_id! } })} style={{ flex: 1, paddingVertical: 12 }}>
                <T color={done ? colors.muted : colors.text} style={done && { textDecorationLine: "line-through" }}>{item.content}</T>
                {item.due_on && <T size="small" color={item.late && !done ? colors.errorText : colors.text2}>{item.late && !done ? `Late, ${day(item.due_on)}` : day(item.due_on)}</T>}
              </Pressable>
            </View>
            <Rule />
          </View>
        );
      })}
    </View>
  );
}

export function History({ rows, empty }: { rows: SessionRow[]; empty: string }) {
  if (!rows.length) return <T color={colors.text2}>{empty}</T>;
  return (
    <View>
      {rows.map((row) => {
        const [text, color] = row.kind === "incoming" ? URGENCY[row.urgency ?? "normal"] : STATUS[row.status ?? "not_done"];
        return (
          <Pressable key={row.id} accessibilityRole="button" onPress={() => router.push({ pathname: "/assistant/talk/[id]", params: { id: row.id } })} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
            <View style={{ paddingVertical: 12, gap: 2 }}>
              {row.contact && <T size="strong">{row.contact}</T>}
              <T numberOfLines={3}>{row.summary ?? "The report is not written yet"}</T>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                {row.summary && <Dot color={color} />}
                <T size="small" color={colors.text2}>{[row.summary && text, moment(row.started_at)].filter(Boolean).join(", ")}</T>
              </View>
            </View>
            <Rule />
          </Pressable>
        );
      })}
    </View>
  );
}

export function Choice<V extends string>({ label, value, options, onChange }: { label: string; value: V; options: readonly (readonly [V, string])[]; onChange: (value: V) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <T size="strong">{label}</T>
      <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {options.map(([key, text]) => (
          <Pressable key={key} accessibilityRole="radio" accessibilityLabel={`${label}: ${text}`} accessibilityState={{ checked: key === value }} onPress={() => onChange(key)}
            style={{ ...(options.length > 3 ? { width: "31%" } : { flex: 1 }), minHeight: 48, paddingHorizontal: options.length > 3 ? 4 : 12, paddingVertical: 10, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center", borderColor: key === value ? colors.primary : colors.border, backgroundColor: key === value ? colors.primary : colors.input }}>
            <T size="strong" color={key === value ? colors.white : colors.text}>{text}</T>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export const LanguageChoice = (props: { label: string; value: Language; onChange: (value: Language) => void }) => <Choice {...props} options={LANGUAGES} />;

export function Plans({ tasks }: { tasks: Overview["tasks"] }) {
  return (
    <View>
      {tasks.map((task) => (
        <Pressable key={task.id} accessibilityRole="button" onPress={() => router.push({ pathname: "/assistant/task/[id]", params: { id: task.id } })} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
          <View style={{ paddingVertical: 12 }}><T size="strong">{task.contact}</T><T numberOfLines={2} color={colors.text2}>{task.request}</T>{!!task.when && <T size="small" color={colors.primary}>Call on {task.when}</T>}</View>
          <Rule />
        </Pressable>
      ))}
    </View>
  );
}

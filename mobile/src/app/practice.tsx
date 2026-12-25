import DateTimePicker from "@react-native-community/datetimepicker";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Keyboard, Platform, Pressable, RefreshControl, View } from "react-native";
import { Back } from "@/components/Assistant";
import { Button, colors, Dot, Field, Notice, Page, Quiet, Rule, T } from "@/components/ui";
import { addCall, explain, getCalls, type CallRow, type Problem, type Status } from "@/lib/api";
import { waited } from "@/lib/lines";
import { useSession } from "@/lib/session";

const DAY = 86_400_000;
const LABELS: Record<Status, [string, string]> = { done: ["हो गया", colors.success], not_sure: ["Not sure", colors.warning], not_done: ["Not done", colors.error] };
const iso = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

/** Calls the person has put off: the AI plays the other side, so they can practise first. */
export default function Practice() {
  const { setMe } = useSession();
  const [calls, setCalls] = useState<CallRow[] | null>(null);
  const [request, setRequest] = useState("");
  const [since, setSince] = useState(new Date());
  const [oldest] = useState(() => new Date(Date.now() - 730 * DAY));
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);

  const load = useCallback(async () => {
    try {
      const reply = await getCalls();
      setMe(reply.user);
      setCalls(reply.calls);
      setProblem(null);
    } catch (error) {
      setProblem(explain(error));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useFocusEffect(useCallback(() => void load(), [load]));

  async function add() {
    Keyboard.dismiss();
    setBusy(true);
    setProblem(null);
    setPicking(false);
    try {
      await addCall(request, iso(since));
      setRequest("");
      setSince(new Date());
      await load();
    } catch (error) {
      setProblem(explain(error));
    }
    setBusy(false);
  }

  const today = iso(since) === iso(new Date());
  const [longest, ...rest] = calls ?? [];
  const open = (id: string) => router.push({ pathname: "/call/[id]", params: { id } });

  return (
    <Page refresh={<RefreshControl refreshing={pulling} tintColor={colors.primary} onRefresh={async () => { setPulling(true); await load(); setPulling(false); }} />}>
      <Back />
      <T size="title">Practice with AI</T>
      <T color={colors.text2}>Add a call you are avoiding. The AI makes it, and you play the other side.</T>

      <View style={{ gap: 8 }}>
        <Field label="Which call are you avoiding?" placeholder="Pucho mera phone repair hua ya nahi" value={request} onChangeText={setRequest} maxLength={500} multiline
          error={problem?.fields.request} submitBehavior="blurAndSubmit" returnKeyType="done" />
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Quiet text={today ? "Since today" : `Since ${since.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`} label="Avoiding it since. Change the date"
            onPress={() => { Keyboard.dismiss(); setPicking(!picking); }} style={{ paddingHorizontal: 0 }} />
          <Button text={busy ? "Adding" : "Add call"} disabled={busy} onPress={add} />
        </View>
        {picking && (
          <DateTimePicker value={since} mode="date" display={Platform.OS === "ios" ? "inline" : "default"} accentColor={colors.primary} themeVariant="light"
            maximumDate={new Date()} minimumDate={oldest}
            onValueChange={(_, date) => { setSince(date); setPicking(false); }} onDismiss={() => setPicking(false)} />
        )}
        {problem?.fields.since && <T size="small" color={colors.errorText}>{problem.fields.since}</T>}
      </View>
      <Notice text={problem?.message} />

      {calls?.length === 0 && <T color={colors.text2}>Think of the call you have put off the longest, and add it above.</T>}
      {longest && (
        <Pressable accessibilityRole="button" onPress={() => open(longest.id)} style={({ pressed }) => ({ padding: 24, borderRadius: 16, backgroundColor: colors.primary, opacity: pressed ? 0.9 : 1, gap: 4 })}>
          <T size="title" color={colors.white} style={{ fontSize: 52, lineHeight: 66 }}>{waited(longest.age)}</T>
          <T color={colors.bg2}>{longest.age === 0 ? "Added today" : "Waiting the longest"}</T>
          <T size="heading" color={colors.white}>{longest.request}</T>
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 12 }}>
            <T size="strong" color={colors.white}>{longest.status ? "See the result" : "Practise this call"}</T>
            {longest.status && <T color={colors.white}>{LABELS[longest.status][0]}</T>}
          </View>
        </Pressable>
      )}
      {rest.length > 0 && (
        <View>
          {rest.map((row) => (
            <Pressable key={row.id} accessibilityRole="button" onPress={() => open(row.id)} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 16, minHeight: 64, paddingVertical: 12 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T>{row.request}</T>
                  {row.status && <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Dot color={LABELS[row.status][1]} /><T size="small" color={colors.text2}>{LABELS[row.status][0]}</T></View>}
                </View>
                <T size="strong">{waited(row.age)}</T>
              </View>
              <Rule />
            </Pressable>
          ))}
        </View>
      )}
    </Page>
  );
}

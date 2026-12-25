import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Alert, Image, Pressable, RefreshControl, ScrollView, StyleSheet, View, type ScrollViewInstance } from "react-native";
import { Reminders } from "@/components/Assistant";
import { Pill, verdict } from "@/components/CallCard";
import { box } from "@/components/Flow";
import { Icon, type IconName } from "@/components/Icon";
import { Bell } from "@/components/Top";
import { colors, Notice, Page, T, Waiting } from "@/components/ui";
import { explain } from "@/lib/api";
import { cancelTask, deleteTalk, recently } from "@/lib/assistant";
import { taskRows, type TaskRow } from "@/lib/tasks";
import { useOverview } from "@/lib/useOverview";

const GREEN = "#0f7a4c", PURPLE = "#4a2bc2", BLUE = "#1a56c4";
const SHOW = { all: "All", scheduled: "Scheduled", progress: "In Progress", completed: "Completed", follow: "Follow-ups" };
type Show = keyof typeof SHOW;
const EMPTY: Record<Show, string> = {
  all: "No tasks yet. Tap New Task and say what the AI should ask.", scheduled: "Plans you have not started will wait here.", progress: "Calls that are running or still miss an answer will be here.",
  completed: "Calls with every answer will be here.", follow: "When a call needs a follow-up, it will be here.",
};
const newTask = () => router.push({ pathname: "/assistant/outgoing", params: { mode: "new" } });

export default function Tasks() {
  const { show: asked } = useLocalSearchParams<{ show?: Show }>();
  const { all, trouble, pulling, pull } = useOverview();
  const [show, setShow] = useState<Show>(asked ?? "all");
  const [last, setLast] = useState(asked);
  const [note, setNote] = useState("");
  if (asked !== last) {
    setLast(asked);
    setShow(asked ?? "all");
  }
  // "Follow-ups" is the last chip, so it is moved into view.
  const chips = useRef<ScrollViewInstance>(null);
  useEffect(() => { if (show === "follow") chips.current?.scrollToEnd(); }, [show]);
  const rows = all ? taskRows(all) : [];
  const count = (state: Show) => (all ? rows.filter((row) => state === "all" || row.state === state).length : "–");
  const shown = rows.filter((row) => show === "all" || row.state === show);
  const follow = all?.reminders ?? [];

  const remove = (work: Promise<unknown>) => { setNote(""); work.then(pull).catch((error) => setNote(explain(error).message)); };
  function more(row: TaskRow) {
    const call = row.session;
    const sure = () => Alert.alert(call ? "Delete this call?" : "Delete this task?", call ? "Its words, report, minutes and follow-ups are removed. The plan goes back to Scheduled." : "The AI will not make the call. The plan is removed.", [
      { text: "Keep it", style: "cancel" }, { text: "Delete", style: "destructive", onPress: () => remove(call ? deleteTalk(call.id) : cancelTask(row.key)) },
    ]);
    // Android shows three buttons at most.
    Alert.alert(row.contact || "Task", row.title, [{ text: "Close", style: "cancel" }, { text: "Delete", style: "destructive", onPress: sure },
      call && row.task ? { text: "Call again", onPress: () => router.push({ pathname: "/assistant/task/[id]", params: { id: row.task! } }) } : { text: "Open", onPress: () => open(row) }], { cancelable: true });
  }

  return (
    <Page bar refresh={<RefreshControl refreshing={pulling} tintColor={colors.primary} onRefresh={pull} />}>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52 }}>
          <Image source={require("../../../assets/emblem.png")} style={{ width: 44, height: 44, marginLeft: -4 }} accessible={false} />
          <T size="heading" maxFontSizeMultiplier={1.2} style={{ flex: 1 }}><T size="heading" maxFontSizeMultiplier={1.2} color={colors.primary}>Ask</T>ByCall</T>
          <Bell waiting={follow.length} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1 }}><T size="title">Tasks</T><T color={colors.text2} style={{ fontSize: 16, lineHeight: 22 }}>Manage your AI calling tasks and follow-ups.</T></View>
          <Pressable accessibilityRole="button" onPress={newTask} style={({ pressed }) => [look.add, pressed && { opacity: 0.88 }]}><Icon name="plus" size={20} color={colors.white} /><T size="strong" maxFontSizeMultiplier={1.2} color={colors.white} style={{ fontSize: 16 }}>New Task</T></Pressable>
        </View>
      </View>

      <ScrollView ref={chips} horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingVertical: 4 }}>
        {(Object.keys(SHOW) as Show[]).map((key) => {
          const on = key === show;
          return (
            <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={SHOW[key]} onPress={() => setShow(key)} style={[look.chip, on && look.on]}>
              <T size="strong" maxFontSizeMultiplier={1.2} color={on ? colors.white : colors.text} style={{ fontSize: 14, lineHeight: 20 }}>{SHOW[key]}</T>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={{ flexDirection: "row", gap: 8 }}>
        <Tile icon="calendar" color={colors.primary} back="#dceafe" number={count("all")} label={"Total\nTasks"} onPress={() => setShow("all")} />
        <Tile icon="clock" color={PURPLE} back="#e9e3fc" number={count("scheduled")} label="Scheduled" onPress={() => setShow("scheduled")} />
        <Tile icon="call" color={GREEN} back="#dff6ec" number={count("progress")} label={"In\nProgress"} onPress={() => setShow("progress")} />
        <Tile icon="check" color={GREEN} back="#d3f2e5" number={count("completed")} label="Completed" onPress={() => setShow("completed")} />
      </View>

      <Notice text={note || trouble} />
      {!all ? !trouble && <Waiting /> : (
        <>
          {show !== "follow" && (shown.length ? (
            <View style={{ gap: 10 }}>
              {show === "scheduled" && <T size="small" color={colors.text2}>The AI never calls by itself. Open a task and tap Start AI Call when you are ready.</T>}
              {shown.map((row) => <TaskCard key={row.key} row={row} onMore={() => more(row)} />)}
            </View>
          ) : <View style={box.card}><T color={colors.text2}>{EMPTY[show]}</T></View>)}
          {(show === "follow" || (show === "all" && follow.length > 0)) && (
            <View style={[box.card, { gap: 4 }]}>
              <T size="heading">Follow-ups</T>
              {follow.length ? <Reminders list={follow} open /> : <T color={colors.text2}>{EMPTY.follow}</T>}
            </View>
          )}
        </>
      )}
    </Page>
  );
}

function open({ session, live, key }: TaskRow) {
  if (session && !live) router.push({ pathname: "/assistant/details/[id]", params: { id: session.id } });
  else if (!session) router.push({ pathname: "/assistant/task/[id]", params: { id: key } });
}

function TaskCard({ row, onMore }: { row: TaskRow; onMore: () => void }) {
  const { session, live, when, state } = row;
  const pill = live ? { text: "Live Call", icon: "wave" as const, color: GREEN, back: "#d3f2e5" } : session ? verdict({ ...session, written: !!session.summary }) : when ? { text: "Scheduled", icon: "calendar" as const, color: BLUE, back: "#d5e6fd" } : { text: "Not started", icon: "clock" as const, color: colors.text2, back: colors.bg2 };
  const [icon, color, back]: [IconName, string, string] = state === "completed" ? ["check", GREEN, "#d3f2e5"] : session ? ["call", GREEN, "#dff6ec"] : when ? ["calendar", colors.primary, "#d5e6fd"] : ["script", PURPLE, "#e9e3fc"];
  const time = live ? "In progress" : session ? recently(session.started_at) : when ?? "No time chosen";
  return (
    <View style={[box.card, { flexDirection: "row", alignItems: "center", padding: 0 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${row.title}. ${row.contact}. ${time}. ${pill.text}`} disabled={live} onPress={() => open(row)} style={({ pressed }) => [look.card, pressed && { opacity: 0.7 }]}>
        <View style={[look.badge, { backgroundColor: back }]}><Icon name={icon} color={color} /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <T size="strong" maxFontSizeMultiplier={1.3} numberOfLines={2} style={{ lineHeight: 23 }}>{row.title}</T>
          {!!row.contact && <T size="small" maxFontSizeMultiplier={1.3} numberOfLines={1} color={colors.text2}>{row.contact}</T>}
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 10, rowGap: 6, marginTop: 4 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 }}><Icon name={live ? "wave" : "calendar"} size={16} color={live ? GREEN : colors.text2} /><T size="small" maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ fontSize: 14, flexShrink: 1 }}>{time}</T></View>
            <Pill {...pill} />
          </View>
        </View>
      </Pressable>
      {!live && <Pressable accessibilityRole="button" accessibilityLabel={`More for ${row.contact || row.title}`} onPress={onMore} style={({ pressed }) => [look.more, pressed && { opacity: 0.5 }]}><Icon name="more" size={22} color={colors.text} /></Pressable>}
    </View>
  );
}

const Tile = ({ icon, color, back, number, label, onPress }: { icon: IconName; color: string; back: string; number: number | string; label: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={`${label.replace("\n", " ")}, ${number}`} onPress={onPress} style={({ pressed }) => [look.tile, { backgroundColor: back }, pressed && { opacity: 0.8 }]}>
    <Icon name={icon} size={24} color={color} />
    <T size="heading" maxFontSizeMultiplier={1.2} style={{ lineHeight: 28, fontVariant: ["tabular-nums"] }}>{number}</T>
    <T size="small" maxFontSizeMultiplier={1.1} style={{ fontSize: 13, lineHeight: 16, textAlign: "center" }}>{label}</T>
  </Pressable>
);

const SOFT = "0 4px 14px rgba(41, 68, 136, 0.08)";
const look = StyleSheet.create({
  add: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, borderRadius: 24, backgroundColor: colors.primary, experimental_backgroundImage: "linear-gradient(145deg, #2f86f6 0%, #1d65e5 70%)", boxShadow: "0 6px 16px rgba(29, 101, 229, 0.2)" },
  chip: { minHeight: 48, justifyContent: "center", paddingHorizontal: 16, borderRadius: 24, backgroundColor: colors.card, boxShadow: SOFT },
  on: { backgroundColor: colors.primary, experimental_backgroundImage: "linear-gradient(145deg, #2f86f6 0%, #1d65e5 70%)" },
  tile: { flex: 1, minHeight: 104, paddingVertical: 10, paddingHorizontal: 4, gap: 2, borderRadius: 16, borderWidth: 2, borderColor: "rgba(255, 255, 255, 0.8)", alignItems: "center", boxShadow: SOFT },
  card: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, paddingLeft: 14 },
  badge: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  more: { width: 48, minHeight: 56, alignSelf: "stretch", alignItems: "center", justifyContent: "center", transform: [{ rotate: "90deg" }] },
});

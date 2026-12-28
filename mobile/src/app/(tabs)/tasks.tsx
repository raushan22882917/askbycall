import { router, useLocalSearchParams } from "expo-router";
import { useState, type ReactNode } from "react";
import { Alert, Image, RefreshControl, StyleSheet, View } from "react-native";
import { Pill, verdict } from "@/components/CallCard";
import { box, Group } from "@/components/Flow";
import { Icon, type IconName } from "@/components/Icon";
import { Bell } from "@/components/Top";
import { Press, Rise } from "@/components/Motion";
import { Segments } from "@/components/Segments";
import { Skeleton } from "@/components/Skeleton";
import { Button, colors, Notice, Page, T } from "@/components/ui";
import { explain } from "@/lib/api";
import { cancelTask, day, deleteTalk, recently, setReminder, type Reminder } from "@/lib/assistant";
import { taskRows, type TaskRow } from "@/lib/tasks";
import { useOverview } from "@/lib/useOverview";

const GREEN = "#0f7a4c", PURPLE = "#4a2bc2", BLUE = "#1a56c4";
const SHOW = { all: "All", scheduled: "Planned", progress: "Open", completed: "Done", follow: "Follow-ups" };
type Show = keyof typeof SHOW;
const EMPTY: Record<Show, string> = {
  all: "No tasks yet. Say what the AI should ask, and it makes the call.", scheduled: "Tasks you have not started will be here.", progress: "Calls that still miss an answer will be here.",
  completed: "Calls with every answer will be here.", follow: "Things to do after a call will be here.",
};
const STATES = ["scheduled", "progress", "completed"] as const;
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
  const rows = all ? taskRows(all) : [];
  const follow = all?.reminders ?? [];
  const parts = STATES.filter((state) => show === "all" || show === state).map((state) => ({ state, list: rows.filter((row) => row.state === state) })).filter(({ list }) => list.length);
  const follows = (show === "all" || show === "follow") && follow.length > 0;

  const remove = (work: Promise<unknown>) => { setNote(""); work.then(pull).catch((error) => setNote(explain(error).message)); };
  function more(row: TaskRow) {
    const call = row.session;
    const sure = () => Alert.alert(call ? "Delete this call?" : "Delete this task?", call ? "Its words, report, minutes and follow-ups are removed. The plan goes back to Planned." : "The AI will not make the call. The plan is removed.", [
      { text: "Keep it", style: "cancel" }, { text: "Delete", style: "destructive", onPress: () => remove(call ? deleteTalk(call.id) : cancelTask(row.key)) },
    ]);
    // Android shows three buttons at most.
    Alert.alert(row.contact || "Task", row.title, [{ text: "Close", style: "cancel" }, { text: "Delete", style: "destructive", onPress: sure },
      call && row.task ? { text: "Call again", onPress: () => router.push({ pathname: "/assistant/task/[id]", params: { id: row.task! } }) } : { text: "Open", onPress: () => open(row) }], { cancelable: true });
  }

  return (
    <Page bar refresh={<RefreshControl refreshing={pulling} tintColor={colors.primary} onRefresh={pull} />}>
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52 }}>
          <Image source={require("../../../assets/emblem.png")} style={{ width: 44, height: 44, marginLeft: -4 }} accessible={false} />
          <T size="heading" maxFontSizeMultiplier={1.2} style={{ flex: 1 }}><T size="heading" maxFontSizeMultiplier={1.2} color={colors.primary}>Ask</T>ByCall</T>
          <Bell waiting={follow.length} />
        </View>
        <T size="title">Tasks</T>
        <T color={colors.text2} style={{ fontSize: 16 }}>Calls your AI makes for you.</T>
      </View>

      <Segments value={show} onChange={setShow} options={(Object.keys(SHOW) as Show[]).map((key) => ({ key, text: SHOW[key] }))} />

      <Notice text={note || trouble} />
      {!all ? !trouble && <Skeleton rows={4} /> : parts.length || follows ? (
        <>
          {parts.map(({ state, list }) => (
            <Section key={`${show} ${state}`} title={SHOW[state]} count={list.length === 1 ? "1 task" : `${list.length} tasks`}>
              {list.map((row) => <TaskCard key={row.key} row={row} onMore={() => more(row)} />)}
            </Section>
          ))}
          {follows && <Section key={`${show} follow`} title={SHOW.follow} count={`${follow.length} to do`}>{follow.map((item) => <FollowUp key={item.id} item={item} />)}</Section>}
        </>
      ) : (
        <View style={[box.card, { gap: 12 }]}>
          <T color={colors.text2}>{EMPTY[show]}</T>
          {show === "all" && <Button text="Create a task" color={colors.bg2} on={colors.primary} onPress={newTask} />}
        </View>
      )}
    </Page>
  );
}

function open({ session, live, key }: TaskRow) {
  if (session && !live) router.push({ pathname: "/assistant/details/[id]", params: { id: session.id } });
  else if (!session) router.push({ pathname: "/assistant/task/[id]", params: { id: key } });
}

/** The same as a day in Call History: a name, a number, and rows in one card. */
const Section = ({ title, count, children }: { title: string; count: string; children: ReactNode }) => (
  <Rise style={{ gap: 10 }}>
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
      <T size="strong" accessibilityRole="header">{title}</T><T size="small" color={colors.text2} style={{ lineHeight: 25 }}>{count}</T>
    </View>
    <Group>{children}</Group>
  </Rise>
);

function TaskCard({ row, onMore }: { row: TaskRow; onMore: () => void }) {
  const { session, live, when, state } = row;
  const pill = live ? { text: "Live Call", icon: "wave" as const, color: GREEN, back: "#d3f2e5" } : session ? verdict({ ...session, written: !!session.summary }) : when ? { text: "Scheduled", icon: "calendar" as const, color: BLUE, back: "#d5e6fd" } : { text: "Not started", icon: "clock" as const, color: colors.text2, back: colors.bg2 };
  const [icon, color, back]: [IconName, string, string] = state === "completed" ? ["check", GREEN, "#d3f2e5"] : session ? ["out", colors.primary, "#d5e6fd"] : when ? ["calendar", colors.primary, "#d5e6fd"] : ["script", PURPLE, "#e9e3fc"];
  // "the person who did not answer" is not a name, and the task already says it.
  const name = row.contact.length > 24 && row.title.toLowerCase().includes(row.contact.toLowerCase()) ? "" : row.contact;
  const time = live ? "Now" : session ? recently(session.started_at) : when;
  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <Press accessibilityRole="button" accessibilityLabel={[row.contact, row.title, time, pill.text].filter(Boolean).join(". ")} disabled={live} onPress={() => open(row)} style={look.row}>
        <View style={[look.badge, { backgroundColor: back }]}><Icon name={icon} color={color} /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <T size="strong" maxFontSizeMultiplier={1.3} numberOfLines={name ? 1 : 2}>{name || row.title}</T>
          {!!name && <T size="small" maxFontSizeMultiplier={1.3} numberOfLines={2} color={colors.text2}>{row.title}</T>}
          <View style={look.facts}>
            {!!time && <View style={{ flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 1 }}><Icon name="clock" size={16} color={colors.text2} /><T size="small" maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ fontSize: 14, flexShrink: 1 }}>{time}</T></View>}
            <Pill {...pill} />
          </View>
        </View>
      </Press>
      {!live && <Press accessibilityRole="button" accessibilityLabel={`More for ${row.contact || row.title}`} onPress={onMore} style={look.more}><View style={{ transform: [{ rotate: "90deg" }] }}><Icon name="more" size={22} color={colors.text2} /></View></Press>}
    </View>
  );
}

/** The round mark ticks it off. The words open the call it came from. */
function FollowUp({ item }: { item: Reminder }) {
  const [done, setDone] = useState(false);
  const set = () => { setDone(!done); setReminder(item.id, !done).catch(() => setDone(done)); };
  const late = !!item.late && !done;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <Press deep={0.92} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={item.content} onPress={set} style={[look.badge, look.mark, done && { borderColor: "#d3f2e5", backgroundColor: "#d3f2e5" }]}>
        <Icon name="tick" size={22} color={done ? GREEN : colors.border} />
      </Press>
      <Press accessibilityRole="button" accessibilityLabel={`Open the call. ${item.content}`} onPress={() => router.push({ pathname: "/assistant/details/[id]", params: { id: item.session_id } })} style={look.row}>
        <View style={{ flex: 1, gap: 2 }}>
          <T maxFontSizeMultiplier={1.3} numberOfLines={3} color={done ? colors.muted : colors.text} style={[{ fontSize: 16, lineHeight: 23 }, done && { textDecorationLine: "line-through" }]}>{item.content}</T>
          {!!item.due_on && <View style={look.facts}><Pill icon="clock" text={late ? `Late, ${day(item.due_on)}` : day(item.due_on)} color={late ? colors.errorText : colors.text2} back={late ? "#fde4e7" : colors.bg2} /></View>}
        </View>
        <Icon name="chevron" size={18} color={colors.text2} />
      </Press>
    </View>
  );
}

const look = StyleSheet.create({
  row: { flex: 1, minHeight: 80, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  badge: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  mark: { borderWidth: 2, borderColor: colors.border, backgroundColor: colors.input },
  facts: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12, rowGap: 4, marginTop: 4 },
  more: { width: 44, minHeight: 56, marginRight: -8, alignSelf: "stretch", alignItems: "center", justifyContent: "center" },
});

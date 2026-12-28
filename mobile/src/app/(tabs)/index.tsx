import { router, type Href } from "expo-router";
import { useEffect, useState } from "react";
import { AppState, Image, RefreshControl, ScrollView, StyleSheet, View, type ImageSourcePropType } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { STATUS } from "@/components/Assistant";
import { box, Group } from "@/components/Flow";
import { Icon, type IconName } from "@/components/Icon";
import { ResultCard } from "@/components/ResultCard";
import { useHomeForward } from "@/components/ForwardCard";
import { ForwardMini, ForwardPanel } from "@/components/ForwardSwitch";
import { StatusCard } from "@/components/StatusCard";
import { WalletCard } from "@/components/WalletCard";
import { Press, Rise } from "@/components/Motion";
import { Skeleton } from "@/components/Skeleton";
import { BAR, colors, Notice, T } from "@/components/ui";
import { getCalls } from "@/lib/api";
import { recently, type SessionRow } from "@/lib/assistant";
import { useSession } from "@/lib/session";
import { home, spot, type Spot } from "@/lib/tour";
import { useOverview } from "@/lib/useOverview";

const PURPLE = "#4a2bc2";
const GREEN = "#0f7a4c";

const QUICK: [IconName, string, Href][] = [
  ["mic", "Speak\n& Call", { pathname: "/assistant/outgoing", params: { mode: "speak" } }],
  ["translate", "Translate\nCall", { pathname: "/assistant/outgoing", params: { mode: "translate" } }],
  ["script", "Call\nScript", { pathname: "/assistant/outgoing", params: { mode: "script" } }],
  ["calendar", "Schedule\nCall", { pathname: "/assistant/outgoing", params: { mode: "schedule" } }],
  ["sparkle", "Practice\nwith AI", "/practice"],
];

const greet = () => {
  const hour = new Date().getHours();
  return hour >= 4 && hour < 12 ? "Good Morning" : hour >= 12 && hour < 17 ? "Good Afternoon" : "Good Evening";
};

export default function Home() {
  return useSession().state === "in" ? <Dashboard /> : null;
}

function Dashboard() {
  const { me, setMe } = useSession();
  const edge = useSafeAreaInsets();
  const { all, trouble, pulling, pull } = useOverview();
  const [hello, setHello] = useState(greet);
  const forward = useHomeForward();

  useEffect(() => {
    const watcher = AppState.addEventListener("change", (now) => now === "active" && setHello(greet()));
    return () => watcher.remove();
  }, []);
  // The name is missing when the phone had no internet at the start.
  useEffect(() => {
    if (all && !me) getCalls().then(({ user }) => setMe(user)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, me]);

  const waiting = all?.reminders.length ?? 0;
  const count = (kind: "incoming" | "outgoing" | "completed") => all?.counts?.[kind] ?? "–";
  return (
    <View style={look.back}>
      <ScrollView ref={(list) => { home.list = list; }} scrollEventThrottle={32} onScroll={({ nativeEvent }) => { home.at = nativeEvent.contentOffset.y; }} refreshControl={<RefreshControl refreshing={pulling} tintColor={colors.primary} onRefresh={pull} />} contentContainerStyle={{ paddingTop: edge.top + 8, paddingBottom: edge.bottom + BAR + 16 }}>
        <View style={look.page}>
          <View style={look.row}>
            <Image source={require("../../../assets/emblem.png")} style={{ width: 44, height: 44, marginLeft: -4 }} accessible={false} />
            <View style={{ flex: 1 }}>
              <T size="heading" maxFontSizeMultiplier={1.2} style={{ lineHeight: 27 }}>AskByCall</T>
              <T size="small" maxFontSizeMultiplier={1.2} numberOfLines={1} color={colors.text2} style={{ fontSize: 13, lineHeight: 17 }}>AI Calling Assistant</T>
            </View>
            {forward && <ForwardMini forward={forward} />}
            <Press deep={0.92} accessibilityRole="button" accessibilityLabel={waiting ? `Things to do, ${waiting}` : "Things to do"} onPress={() => router.navigate({ pathname: "/tasks", params: { show: "follow" } })} hitSlop={4} style={look.round}>
              <Icon name="bell" color={colors.text} size={22} />
              {waiting > 0 && <View style={look.unread} />}
            </Press>
            <Press deep={0.92} accessibilityRole="button" accessibilityLabel="Profile" onPress={() => router.navigate("/profile")} hitSlop={4} style={[look.round, look.face]}>
              {me ? <T size="strong" maxFontSizeMultiplier={1.1} color={colors.primary}>{[...me.first_name][0]?.toUpperCase()}</T> : <Icon name="person" size={22} />}
            </Press>
          </View>

          <View style={{ paddingTop: 12, paddingBottom: 8 }}>
            <Image source={require("../../../assets/home-wave.png")} style={look.wave} resizeMode="stretch" accessible={false} />
            <T size="title" maxFontSizeMultiplier={1.3} style={{ fontSize: 26, lineHeight: 34 }}>{hello}{me ? `, ${me.first_name}` : ""} 👋</T>
            <T maxFontSizeMultiplier={1.3} color={colors.text2} style={{ fontSize: 16, lineHeight: 22, maxWidth: 250 }}>Let AI handle your calls, so you can focus on what matters.</T>
          </View>

          {all?.callback && <ResultCard key={all.callback.id} waiting={all.callback} />}

          <Rise at={1} style={{ flexDirection: "row", gap: 12 }}>
            <Helper spot="in" art={require("../../../assets/robot-in.png")} title="AI Receptionist" text="Answers your calls when you’re busy or unavailable." tag="Incoming" tagIcon="in" tagColor={GREEN} color={colors.primary} action="Open" icon="robot" to="/assistant/incoming" back="linear-gradient(140deg, #cfe4fd 0%, #a9d0fc 100%)" />
            <Helper spot="out" art={require("../../../assets/robot-out.png")} title="AI Caller" text="Makes calls on your behalf to get things done." tag="Outgoing" tagIcon="out" tagColor={PURPLE} color={PURPLE} action="Create a Task" icon="plus" to={{ pathname: "/assistant/outgoing", params: { mode: "new" } }} back="linear-gradient(140deg, #e6defc 0%, #bfc3fb 100%)" />
          </Rise>

          {forward && <ForwardPanel forward={forward} />}

          <WalletCard />

          {all?.settings.status !== undefined && <Rise at={2}><StatusCard status={all.settings.status} /></Rise>}

          <Rise at={3} style={[box.card, look.tools]}>
            {QUICK.map(([icon, label, to]) => (
              <Press key={label} accessibilityRole="button" accessibilityLabel={label.replace("\n", " ")} onPress={() => router.push(to)} style={look.quick}>
                <View style={box.badge}><Icon name={icon} /></View>
                <T size="strong" maxFontSizeMultiplier={1.1} style={{ fontSize: 13, lineHeight: 17, textAlign: "center" }}>{label}</T>
              </Press>
            ))}
          </Rise>

          <Rise at={4} style={{ gap: 8 }}>
            <View style={[look.row, { justifyContent: "space-between" }]}>
              <T size="heading">Your Activity</T>
              <Press accessibilityRole="button" accessibilityLabel="View all calls" onPress={() => router.navigate({ pathname: "/calls", params: { show: "all" } })} style={look.all}>
                <T size="strong" color={colors.primary} style={{ fontSize: 15 }}>View All</T><Icon name="arrow" size={18} />
              </Press>
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Count icon="in" color={PURPLE} back="#e9e3fc" number={count("incoming")} label={"Incoming\nCalls"} to={{ pathname: "/calls", params: { show: "incoming" } }} />
              <Count icon="out" color={colors.primary} back="#d5e6fd" number={count("outgoing")} label={"Outgoing\nTasks"} to={{ pathname: "/calls", params: { show: "outgoing" } }} />
              <Count icon="check" color={GREEN} back="#d3f2e5" number={count("completed")} label={"Calls\nCompleted"} to={{ pathname: "/calls", params: { show: "all" } }} />
            </View>
          </Rise>

          <Rise at={5} style={{ flexDirection: "row", gap: 12 }}>
            <Found icon="target" title="Leads" text={!all?.leads?.open ? "People who may buy" : all.leads.hot ? `${all.leads.open} open, ${all.leads.hot} hot` : `${all.leads.open} open`} to="/assistant/leads" />
          </Rise>

          <Rise at={6} style={{ gap: 8 }}>
            <T size="heading">Recent Activity</T>
            <Notice text={trouble} />
            {!all ? !trouble && <Skeleton /> : all.sessions.length ? <Group>{all.sessions.slice(0, 3).map((row) => <Recent key={row.id} row={row} />)}</Group> : (
              <View style={[look.recent, { padding: 16 }]}><T color={colors.text2} style={{ flex: 1 }}>No calls yet. Open AI Receptionist and start a test call to see your first report here.</T></View>
            )}
          </Rise>
        </View>
      </ScrollView>
      {/* Keeps the clock readable when the page is scrolled. */}
      <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: edge.top, backgroundColor: "#e3eefe" }} />
    </View>
  );
}

function Helper({ spot: name, art, title, text, tag, tagIcon, tagColor, color, action, icon, to, back }: { spot: Spot; art: ImageSourcePropType; title: string; text: string; tag: string; tagIcon: IconName; tagColor: string; color: string; action: string; icon: IconName; to: Href; back: string }) {
  return (
    <Press ref={spot(name)} accessibilityRole="button" accessibilityLabel={`${title}. ${text} ${action}`} onPress={() => router.push(to)} style={[look.helper, { experimental_backgroundImage: back }]}>
      <View style={look.tag}><Icon name={tagIcon} size={13} color={tagColor} /><T size="strong" maxFontSizeMultiplier={1.1} color={tagColor} style={{ fontSize: 12, lineHeight: 16 }}>{tag}</T></View>
      <Image source={art} style={{ width: 114, height: 80, marginLeft: -4 }} accessible={false} />
      <T size="strong" maxFontSizeMultiplier={1.2} style={{ fontSize: 19, lineHeight: 25, marginTop: 4 }}>{title}</T>
      <T size="small" maxFontSizeMultiplier={1.2} color={colors.text2} style={{ fontSize: 14, lineHeight: 19, flexGrow: 1 }}>{text}</T>
      <View style={look.action}>
        <Icon name={icon} size={18} color={color} />
        <T size="strong" maxFontSizeMultiplier={1.1} numberOfLines={1} color={color} style={{ fontSize: 14, lineHeight: 20 }}>{action}</T>
        <Icon name="arrow" size={16} color={color} />
      </View>
    </Press>
  );
}

function Count({ icon, color, back, number, label, to }: { icon: IconName; color: string; back: string; number: number | string; label: string; to: Href }) {
  return (
    <Press accessibilityRole="button" accessibilityLabel={`${label.replace("\n", " ")}, ${number}`} onPress={() => router.navigate(to)} style={[look.count, { backgroundColor: back }]}>
      <View style={[look.row, { gap: 8 }]}><Icon name={icon} size={22} color={color} /><T size="title" maxFontSizeMultiplier={1.1} style={{ fontSize: 26, lineHeight: 34, fontVariant: ["tabular-nums"] }}>{number}</T></View>
      <T size="small" maxFontSizeMultiplier={1.2} style={{ fontSize: 13, lineHeight: 17 }}>{label}</T>
    </Press>
  );
}

const Found = ({ icon, title, text, to }: { icon: IconName; title: string; text: string; to: Href }) => (
  <Press accessibilityRole="button" accessibilityLabel={`${title}. ${text}`} onPress={() => router.push(to)} style={[look.recent, { flex: 1 }]}>
    <Icon name={icon} size={26} />
    <View style={{ flex: 1 }}><T size="strong" maxFontSizeMultiplier={1.2}>{title}</T><T size="small" maxFontSizeMultiplier={1.2} color={colors.text2} style={{ fontSize: 14, lineHeight: 18 }}>{text}</T></View>
  </Press>
);

function Recent({ row }: { row: SessionRow }) {
  const incoming = row.kind === "incoming";
  const [text, color, back] = !row.summary ? ["No report yet", colors.text2, colors.bg2]
    : incoming ? ["Summary Ready", "#1a56c4", "#d5e6fd"]
    : row.status === "done" ? ["Completed", GREEN, "#d3f2e5"]
    : [STATUS[row.status ?? "not_done"][0], row.status === "partly" ? "#8a5200" : colors.errorText, row.status === "partly" ? "#fdefd8" : "#fde4e7"];
  const title = incoming ? "Incoming Call" : "Outgoing Task";
  const about = row.summary ?? row.contact ?? "The report is not written yet";
  return (
    <Press accessibilityRole="button" accessibilityLabel={`${title}. ${about}. ${recently(row.started_at)}. ${text}`} onPress={() => router.push({ pathname: "/assistant/details/[id]", params: { id: row.id } })} style={look.talk}>
      <View style={[look.badge, { backgroundColor: incoming ? "#dff6ec" : "#dceafe" }]}><Icon name={incoming ? "in" : "out"} size={24} color={incoming ? GREEN : colors.primary} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={[look.row, { gap: 8, justifyContent: "space-between", flexWrap: "wrap", rowGap: 0 }]}>
          <T size="strong" maxFontSizeMultiplier={1.3}>{title}</T>
          <T size="small" maxFontSizeMultiplier={1.2} color={colors.muted} style={{ fontSize: 13 }}>{recently(row.started_at)}</T>
        </View>
        <T size="small" maxFontSizeMultiplier={1.3} numberOfLines={2} color={colors.text2}>{about}</T>
        <View style={[look.pill, { backgroundColor: back }]}><T size="strong" maxFontSizeMultiplier={1.2} color={color} style={{ fontSize: 13, lineHeight: 18 }}>{text}</T></View>
      </View>
      <Icon name="chevron" size={18} color={colors.text2} />
    </Press>
  );
}

const SOFT = "0 2px 12px rgba(41, 68, 136, 0.06)";
const look = StyleSheet.create({
  back: { flex: 1, backgroundColor: colors.bg, experimental_backgroundImage: "linear-gradient(180deg, #e3eefe 0%, #f2f6fe 45%, #eaf2fe 100%)" },
  page: { width: "100%", maxWidth: 640, alignSelf: "center", paddingHorizontal: 16, gap: 20 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: colors.card, boxShadow: SOFT },
  face: { borderWidth: 2, borderColor: "#7fb0f7", backgroundColor: colors.bg2 },
  unread: { position: "absolute", top: 9, right: 10, width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: colors.card, backgroundColor: colors.error },
  wave: { position: "absolute", right: -16, bottom: -44, width: 330, height: 107 },
  helper: { flex: 1, padding: 14, borderRadius: 24, borderWidth: 1, borderColor: colors.white, overflow: "hidden", boxShadow: SOFT },
  tag: { position: "absolute", zIndex: 1, top: 8, right: 8, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, backgroundColor: "rgba(255, 255, 255, 0.78)" },
  action: { marginTop: 12, minHeight: 44, borderRadius: 22, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: "rgba(255, 255, 255, 0.8)" },
  tools: { flexDirection: "row", paddingHorizontal: 4, paddingVertical: 12 },
  quick: { flex: 1, minHeight: 92, alignItems: "center", gap: 6 },
  all: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 4 },
  count: { flex: 1, padding: 14, gap: 2, borderRadius: 20 },
  recent: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 20, borderWidth: 1, borderColor: colors.white, backgroundColor: colors.card, boxShadow: SOFT },
  talk: { minHeight: 80, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 12 },
  badge: { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  pill: { alignSelf: "flex-start", marginTop: 4, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12 },
});

import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { recently, type SessionRow } from "@/lib/assistant";
import { clock } from "@/lib/lines";
import { box } from "./Flow";
import { Icon, type IconName } from "./Icon";
import { colors, T } from "./ui";

const GREEN = "#0f7a4c";
type Verdict = { text: string; icon: IconName; color: string; back: string };
const good = (text: string): Verdict => ({ text, icon: "check", color: GREEN, back: "#d3f2e5" });
const open = (text: string): Verdict => ({ text, icon: "info", color: "#8a5200", back: "#fdefd8" });
const bad = (text: string): Verdict => ({ text, icon: "missed", color: colors.errorText, back: "#fde4e7" });

export type Outcome = Pick<SessionRow, "kind" | "status" | "urgency"> & { missed?: boolean; written: boolean };
/** How a call went. "Completed" is only used when nothing is left open. */
export function verdict({ kind, status, urgency, missed, written }: Outcome): Verdict {
  if (!written) return { text: "No report yet", icon: "clock", color: colors.text2, back: colors.bg2 };
  if (isMissed({ status, missed })) return bad(kind === "incoming" ? "Missed" : "No answer");
  if (kind === "incoming") return urgency === "urgent" ? { ...bad("Urgent"), icon: "bell" } : good("Completed");
  return status === "done" ? good("Completed") : status === "partly" ? open("Partly answered") : { ...bad("Not answered"), icon: "minus" };
}
export const isMissed = ({ status, missed }: { status: SessionRow["status"]; missed?: boolean }) => !!missed || status === "no_answer";

export const Pill = ({ text, icon, color, back }: Verdict) => (
  <View style={[look.pill, { backgroundColor: back }]}><Icon name={icon} size={15} color={color} /><T size="strong" maxFontSizeMultiplier={1.2} color={color} style={{ fontSize: 13, lineHeight: 18 }}>{text}</T></View>
);

const time = (at: string) => new Date(at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }).toUpperCase();

export function CallCard({ row, day }: { row: SessionRow; day?: boolean }) {
  const incoming = row.kind === "incoming";
  const lost = isMissed(row);
  const result = verdict({ ...row, written: !!row.summary });
  const name = row.contact ?? row.caller ?? (incoming ? row.phone ?? "Unknown caller" : "Outgoing call");
  const about = lost && incoming ? "The caller did not speak" : row.about ?? row.summary ?? "The report is not written yet";
  const [icon, color, back]: [IconName, string, string] = lost ? ["missed", "#c9303c", "#fde4e7"] : incoming ? ["in", GREEN, "#d3f2e5"] : ["out", colors.primary, "#d5e6fd"];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${name}. ${about}. ${incoming ? "Incoming" : "Outgoing"}, ${time(row.started_at)}. ${result.text}`}
      onPress={() => router.push({ pathname: "/assistant/details/[id]", params: { id: row.id } })} style={({ pressed }) => [box.card, look.card, pressed && { opacity: 0.8 }]}>
      <View style={[look.badge, { backgroundColor: back }]}><Icon name={icon} color={color} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <T size="strong" maxFontSizeMultiplier={1.3} numberOfLines={1} style={{ flex: 1 }}>{name}</T>
          <T size="small" maxFontSizeMultiplier={1.2} color={colors.text2} style={{ fontSize: 14, lineHeight: 25 }}>{(day ? recently : time)(row.started_at)}</T>
        </View>
        <T size="small" maxFontSizeMultiplier={1.3} numberOfLines={2} color={colors.text2}>{about}</T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12, rowGap: 4, marginTop: 4 }}>
          {row.seconds != null && <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}><Icon name="clock" size={16} color={colors.text2} /><T size="small" maxFontSizeMultiplier={1.2} style={{ fontSize: 14, fontVariant: ["tabular-nums"] }}>{clock(row.seconds)}</T></View>}
          <Pill {...result} />
        </View>
      </View>
      <Icon name="chevron" size={18} color={colors.text2} />
    </Pressable>
  );
}

export const History = ({ rows, empty }: { rows: SessionRow[]; empty: string }) =>
  rows.length ? <View style={{ gap: 10 }}>{rows.map((row) => <CallCard key={row.id} row={row} day />)}</View> : <T color={colors.text2}>{empty}</T>;

const look = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12 },
  badge: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  pill: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 12 },
});

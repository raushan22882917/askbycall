import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { recentEnd, type Status } from "@/lib/assistant";
import { box } from "./Flow";
import { Icon } from "./Icon";
import { colors, T } from "./ui";

/** What callers hear right now, in short. It opens the page where it is changed. */
export function StatusCard({ status }: { status: Status | null }) {
  const title = status?.text ?? "Not available now?";
  const text = status ? `Your AI tells callers this, ${recentEnd(status)}` : "Set it here, and your AI tells callers";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Right now. ${title}. ${text}`} onPress={() => router.push("/assistant/status")} style={({ pressed }) => [box.card, { flexDirection: "row", alignItems: "center", gap: 12 }, pressed && { opacity: 0.8 }]}>
      <View style={[box.badge, status && { backgroundColor: colors.primary }]}><Icon name={status ? "minus" : "clock"} color={status ? colors.white : colors.primary} /></View>
      <View style={{ flex: 1 }}><T size="strong" numberOfLines={2}>{title}</T><T size="small" color={colors.text2}>{text}</T></View>
      <Icon name="chevron" size={18} color={colors.text2} />
    </Pressable>
  );
}

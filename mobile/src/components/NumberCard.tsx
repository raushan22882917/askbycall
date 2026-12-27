import { router } from "expo-router";
import { View } from "react-native";
import type { Receptionist } from "@/lib/assistant";
import { box } from "./Flow";
import { Icon } from "./Icon";
import { Press } from "./Motion";
import { colors, Dot, T } from "./ui";

/** The number the AI answers, in short. It opens the page where it can be connected and taught. */
export function NumberCard({ phone: { line, knowledge } }: { phone: Receptionist }) {
  const ready = line.state === "ready";
  const title = ready ? "Let AI answer your calls" : line.state === "asked" ? "Waiting for a free number" : "Let AI answer your calls";
  const text = ready && line.empty ? "Your wallet has no credit" : !ready ? "So your AI can answer real calls" : knowledge ? "For the calls you do not take" : "Now teach your AI about your work";
  return (
    <Press accessibilityRole="button" accessibilityLabel={`Your calls. ${title}. ${text}`} onPress={() => router.push("/assistant/number")} style={[box.card, { flexDirection: "row", alignItems: "center", gap: 12 }]}>
      <View style={box.badge}><Icon name="call" /></View>
      <View style={{ flex: 1 }}>
        <T size="strong">{title}</T>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>{ready && <Dot color={line.empty ? colors.error : colors.success} />}<T size="small" color={colors.text2} style={{ flex: 1 }}>{text}</T></View>
      </View>
      <Icon name="chevron" size={18} color={colors.text2} />
    </Press>
  );
}

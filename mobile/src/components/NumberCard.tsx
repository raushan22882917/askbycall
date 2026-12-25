import { router } from "expo-router";
import { Pressable, View } from "react-native";
import type { Receptionist } from "@/lib/assistant";
import { box } from "./Flow";
import { Icon } from "./Icon";
import { colors, Dot, T } from "./ui";

/** The number the AI answers, in short. It opens the page where it can be connected and taught. */
export function NumberCard({ phone: { line, knowledge } }: { phone: Receptionist }) {
  const ready = line.state === "ready";
  const title = ready ? line.number : line.state === "asked" ? "You asked for a number" : "Connect a number";
  const text = !ready ? (line.state === "asked" ? "We are checking your request" : "So your AI can answer real calls") : knowledge ? "Connected. Your AI answers this number" : "Connected. Now teach your AI about your work";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Your number. ${title}. ${text}`} onPress={() => router.push("/assistant/number")} style={({ pressed }) => [box.card, { flexDirection: "row", alignItems: "center", gap: 12 }, pressed && { opacity: 0.8 }]}>
      <View style={box.badge}><Icon name="call" /></View>
      <View style={{ flex: 1 }}>
        <T size="strong">{title}</T>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>{ready && <Dot color={colors.success} />}<T size="small" color={colors.text2} style={{ flex: 1 }}>{text}</T></View>
      </View>
      <Icon name="chevron" size={18} color={colors.text2} />
    </Pressable>
  );
}

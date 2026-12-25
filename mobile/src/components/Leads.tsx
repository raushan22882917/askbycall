import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { leadName, recently, STAGES, type Lead } from "@/lib/assistant";
import { Pill } from "./CallCard";
import { box } from "./Flow";
import { Icon, type IconName } from "./Icon";
import { Rule, colors, T } from "./ui";

export const INTEREST = {
  hot: { text: "Hot", icon: "bolt", color: colors.errorText, back: "#fde4e7" },
  warm: { text: "Warm", icon: "target", color: "#8a5200", back: "#fdefd8" },
  cold: { text: "Cold", icon: "clock", color: colors.text2, back: colors.bg2 },
} as const;
const DONE = { won: { text: "Won", icon: "check", color: "#0f7a4c", back: "#d3f2e5" }, lost: { text: "Lost", icon: "minus", color: colors.text2, back: colors.bg2 } } as const;
export const isOpen = (lead: Lead) => lead.stage === "new" || lead.stage === "contacted";

export const LeadPills = ({ lead }: { lead: Lead }) => (
  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
    {lead.stage === "won" || lead.stage === "lost" ? <Pill {...DONE[lead.stage]} /> : <><Pill {...INTEREST[lead.interest]} /><Pill text={STAGES.find(([key]) => key === lead.stage)![1]} icon={lead.stage === "new" ? "sparkle" : "call"} color="#1a56c4" back="#d5e6fd" /></>}
  </View>
);

export function LeadCard({ lead }: { lead: Lead }) {
  const name = leadName(lead);
  const more = [lead.budget, lead.timing].filter(Boolean).join(", ");
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${name}. Wants ${lead.wants}. ${isOpen(lead) ? INTEREST[lead.interest].text : lead.stage}`} onPress={() => router.push({ pathname: "/assistant/lead/[id]", params: { id: lead.id } })} style={({ pressed }) => [box.card, look.card, pressed && { opacity: 0.8 }]}>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <T size="strong" maxFontSizeMultiplier={1.3} numberOfLines={1} style={{ flex: 1 }}>{name}</T>
          <T size="small" maxFontSizeMultiplier={1.2} color={colors.text2} style={{ fontSize: 14, lineHeight: 25 }}>{recently(lead.updated_at).split(",")[0]}</T>
        </View>
        <T maxFontSizeMultiplier={1.3} numberOfLines={2} style={{ fontSize: 16 }}>{lead.wants}</T>
        {!!more && <T size="small" maxFontSizeMultiplier={1.3} numberOfLines={1} color={colors.text2}>{more}</T>}
        <View style={{ marginTop: 4 }}><LeadPills lead={lead} /></View>
      </View>
      <Icon name="chevron" size={18} color={colors.text2} />
    </Pressable>
  );
}

/** What the AI wrote after a call, one tap away. */
export const After = ({ id, lead, only }: { id: string; lead?: string | null; only?: "lead" }) => (
  <View>
    {!only && <Go icon="note" text="Meeting Minutes" onPress={() => router.push({ pathname: "/assistant/minutes/[id]", params: { id } })} />}
    {!only && !!lead && <Rule />}
    {!!lead && <Go icon="target" text="Lead from this call" onPress={() => router.push({ pathname: "/assistant/lead/[id]", params: { id: lead } })} />}
  </View>
);

export const Go = ({ icon, text, detail, onPress }: { icon: IconName; text: string; detail?: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [look.go, pressed && { opacity: 0.6 }]}>
    <Icon name={icon} size={22} /><View style={{ flex: 1 }}><T>{text}</T>{!!detail && <T size="small" color={colors.text2} numberOfLines={2}>{detail}</T>}</View><Icon name="chevron" size={18} color={colors.text2} />
  </Pressable>
);

const look = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 12 },
  go: { minHeight: 52, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 12 },
});

import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { closeCallback, type Waiting } from "@/lib/assistant";
import { box } from "./Flow";
import { Icon } from "./Icon";
import { Button, colors, Quiet, T } from "./ui";

/** The AI has a result that the person has not heard yet, because they were away or chose "Not now". */
export function ResultCard({ waiting }: { waiting: Waiting }) {
  const [gone, setGone] = useState(false);
  if (gone) return null;
  const later = () => { setGone(true); closeCallback(waiting.id).catch(() => setGone(false)); };
  return (
    <View style={[box.card, { gap: 12 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={[box.badge, { backgroundColor: colors.primary }]}><Icon name="bell" color={colors.white} /></View>
        <View style={{ flex: 1 }}><T size="strong">Your AI has a result</T><T size="small" color={colors.text2} numberOfLines={2}>{waiting.contact ?? (waiting.kind === "incoming" ? "Someone called you" : "Your call is finished")}</T></View>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button text="Hear and answer" onPress={() => router.push({ pathname: "/assistant/callback/[id]", params: { id: waiting.id } })} style={{ flex: 1 }} />
        <Quiet text="Dismiss" label="Dismiss this result" onPress={later} />
      </View>
    </View>
  );
}

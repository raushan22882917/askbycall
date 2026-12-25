import { useKeepAwake } from "expo-keep-awake";
import { View } from "react-native";
import { clock } from "@/lib/lines";
import { BARS } from "@/lib/useVoiceCall";
import { Button, colors, T } from "./ui";

/** The blue card of a running call: who you play, what happens now, the time, and the sound. */
export function LiveCard({ who, state, seconds, levels, onEnd }: { who: string; state: string; seconds: number; levels: number[]; onEnd: () => void }) {
  useKeepAwake();
  return (
    <View style={{ marginTop: 8, padding: 24, borderRadius: 16, backgroundColor: colors.primary, gap: 4 }}>
      <T color={colors.bg2}>{who}</T>
      <T size="title" color={colors.white} accessibilityLiveRegion="polite">{state}</T>
      <T size="title" color={colors.white} style={{ fontSize: 72, lineHeight: 92, fontVariant: ["tabular-nums"] }}>{clock(seconds)}</T>
      {/* The last seconds of sound, so it is clear that the microphone hears you. */}
      <View accessible={false} style={{ height: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        {Array.from({ length: BARS }, (_, i) => (
          <View key={i} style={{ width: 4, borderRadius: 2, backgroundColor: colors.white, height: Math.max(4, Math.min(48, (levels[levels.length - BARS + i] ?? 0) * 280)) }} />
        ))}
      </View>
      <Button text="End call" color={colors.errorText} onPress={onEnd} style={{ marginTop: 16 }} />
    </View>
  );
}

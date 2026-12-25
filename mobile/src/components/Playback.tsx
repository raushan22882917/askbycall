import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useRef } from "react";
import { Pressable, View } from "react-native";
import { clock } from "@/lib/lines";
import { colors, T } from "./ui";

/** Plays the saved call. The file never leaves this phone. */
export function Playback({ file }: { file: string }) {
  const player = useAudioPlayer(file, { updateInterval: 200 });
  const status = useAudioPlayerStatus(player);
  const width = useRef(1);
  const share = status.duration ? Math.min(1, status.currentTime / status.duration) : 0;

  async function toggle() {
    if (status.playing) return player.pause();
    await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
    if (status.didJustFinish || share > 0.99) await player.seekTo(0);
    player.play();
  }
  const jump = (seconds: number) => player.seekTo(Math.max(0, Math.min(status.duration, seconds)));

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 16, padding: 16, borderRadius: 16, backgroundColor: colors.bg2 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={status.playing ? "Pause" : "Play the call"} onPress={toggle}
        style={({ pressed }) => ({ width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 })}>
        {status.playing ? (
          <View style={{ flexDirection: "row", gap: 5 }}>{[0, 1].map((i) => <View key={i} style={{ width: 5, height: 20, backgroundColor: colors.white }} />)}</View>
        ) : (
          <View style={{ marginLeft: 4, borderTopWidth: 11, borderBottomWidth: 11, borderLeftWidth: 18, borderColor: "transparent", borderLeftColor: colors.white }} />
        )}
      </Pressable>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <T size="strong">Listen to the call</T>
          <T size="small" color={colors.text2} style={{ fontVariant: ["tabular-nums"] }}>{clock(status.currentTime)} / {clock(status.duration)}</T>
        </View>
        <Pressable accessibilityRole="adjustable" accessibilityLabel="Place in the call" accessibilityValue={{ text: `${clock(status.currentTime)} of ${clock(status.duration)}` }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]} onAccessibilityAction={({ nativeEvent }) => jump(status.currentTime + (nativeEvent.actionName === "increment" ? 5 : -5))}
          onLayout={({ nativeEvent }) => (width.current = nativeEvent.layout.width)} onPress={({ nativeEvent }) => jump((nativeEvent.locationX / width.current) * status.duration)}
          style={{ height: 32, justifyContent: "center" }}>
          <View pointerEvents="none" style={{ height: 6, borderRadius: 3, backgroundColor: colors.border }}>
            <View style={{ height: 6, borderRadius: 3, width: `${share * 100}%`, backgroundColor: colors.primary }} />
          </View>
        </Pressable>
      </View>
    </View>
  );
}

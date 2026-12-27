import { useAudioPlayer } from "expo-audio";
import { Image, StyleSheet, View } from "react-native";
import { type AiVoice } from "@/lib/api";
import { Icon } from "./Icon";
import { Press } from "./Motion";
import { colors, T } from "./ui";

const VOICES = [
  ["female", "Female", require("../../assets/robot-out.png"), "linear-gradient(140deg, #e6defc 0%, #bfc3fb 100%)"],
  ["male", "Male", require("../../assets/robot-in.png"), "linear-gradient(140deg, #cfe4fd 0%, #a9d0fc 100%)"],
] as const;

/** Two cards. A tap chooses the voice and lets you hear it. */
export function VoiceCards({ value, onChange, big, missing }: { big?: boolean; /** Nothing was chosen, but it must be. */ missing?: boolean; value: AiVoice | null; onChange: (voice: AiVoice) => void }) {
  const female = useAudioPlayer(require("../../assets/voice-female.m4a"));
  const male = useAudioPlayer(require("../../assets/voice-male.m4a"));
  const pick = (voice: AiVoice) => {
    onChange(voice);
    const [now, other] = voice === "female" ? [female, male] : [male, female];
    other.pause();
    now.seekTo(0).then(() => now.play()).catch(() => {});
  };
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: "row", gap: 12 }}>
      {VOICES.map(([key, name, art, back]) => {
        const on = key === value;
        return (
          <Press key={key} accessibilityRole="radio" accessibilityLabel={`${name} voice. Tap to hear it`} accessibilityState={{ checked: on }} onPress={() => pick(key)}
            style={[look.card, { experimental_backgroundImage: back }, big && { gap: 14, paddingTop: 44 }, missing && { borderColor: colors.error }, on && { borderColor: colors.primary }]}>
            {on && <View style={look.tick}><Icon name="tick" size={16} color={colors.white} /></View>}
            <Image source={art} style={big ? { width: 130, height: 91 } : { width: 114, height: 80 }} accessible={false} />
            <T size="heading" maxFontSizeMultiplier={1.2}>{name}</T>
            <View style={look.hear}><Icon name="speaker" size={18} /><T size="strong" maxFontSizeMultiplier={1.1} color={colors.primary} style={{ fontSize: 14, lineHeight: 20 }}>Hear</T></View>
          </Press>
        );
      })}
    </View>
  );
}

const look = StyleSheet.create({
  card: { flex: 1, alignItems: "center", gap: 8, paddingTop: 24, paddingBottom: 14, paddingHorizontal: 12, borderRadius: 24, borderWidth: 3, borderColor: colors.white },
  tick: { position: "absolute", top: 10, right: 10, width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary },
  hear: { minHeight: 40, alignSelf: "stretch", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 20, backgroundColor: "rgba(255, 255, 255, 0.8)" },
});

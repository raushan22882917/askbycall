import { useAudioPlayer } from "expo-audio";
import { useState } from "react";
import { BackHandler, Image, Modal, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { chooseVoice, explain, type AiVoice } from "@/lib/api";
import { useSession } from "@/lib/session";
import { Icon } from "./Icon";
import { Forward } from "./Intro";
import { Press } from "./Motion";
import { colors, Notice, T } from "./ui";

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

/** The only question after signing up. An older server does not know it, and then it is not asked. */
export function ChooseVoice() {
  const { me, setMe } = useSession();
  const edge = useSafeAreaInsets();
  const [voice, setVoice] = useState<AiVoice | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function save() {
    if (!me || !voice) return;
    setBusy(true);
    setNote("");
    try {
      await chooseVoice(voice);
      setMe({ ...me, ai_voice: voice });
    } catch (error) {
      setNote(explain(error).message);
      setBusy(false);
    }
  }
  return (
    <Modal animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => BackHandler.exitApp()}>
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Image source={require("../../assets/setup-wave.png")} style={look.wave} resizeMode="stretch" accessible={false} />
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingTop: edge.top + 24, paddingBottom: 24, paddingHorizontal: 20 }}>
          <View style={look.page}>
            <View style={{ gap: 4 }}>
              <T size="title" style={{ textAlign: "center" }}>Choose your AI’s voice</T>
              <T color={colors.text2} style={{ textAlign: "center" }}>Tap one to hear it. You can change it later in Profile.</T>
            </View>
            <VoiceCards value={voice} onChange={setVoice} />
          </View>
        </ScrollView>
        <View style={[look.page, { gap: 12, paddingHorizontal: 20, paddingBottom: Math.max(edge.bottom, 12) + 8 }]}>
          <Notice text={note} />
          <Forward text={busy ? "Please wait" : "Continue"} disabled={!voice || busy} onPress={() => void save()} />
        </View>
      </View>
    </Modal>
  );
}

const look = StyleSheet.create({
  page: { width: "100%", maxWidth: 480, alignSelf: "center", gap: 28 },
  wave: { position: "absolute", left: 0, right: 0, bottom: 0, width: "100%", height: 90 },
  card: { flex: 1, alignItems: "center", gap: 8, paddingTop: 24, paddingBottom: 14, paddingHorizontal: 12, borderRadius: 24, borderWidth: 3, borderColor: colors.white },
  tick: { position: "absolute", top: 10, right: 10, width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary },
  hear: { minHeight: 40, alignSelf: "stretch", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 20, backgroundColor: "rgba(255, 255, 255, 0.8)" },
});

import { router } from "expo-router";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Dots, Forward } from "@/components/Intro";
import { colors, T } from "@/components/ui";

const STEPS = [
  [require("../../../assets/step-tell.png"), "Tell Us What You Need", "Speak or type the task, like booking, enquiry or a follow-up."],
  [require("../../../assets/step-script.png"), "Get a Ready Script", "We create a clear, natural script in the other person’s language, with audio."],
  [require("../../../assets/step-call.png"), "Make the Call & Save", "Call with confidence, save the answer and mark the task done."],
] as const;

const signUp = () => router.push({ pathname: "/welcome/login", params: { mode: "new" } });

export default function Steps() {
  const edge = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: "#f7faff" }}>
      <ScrollView bounces={false} contentContainerStyle={{ flexGrow: 1, paddingTop: edge.top + 4, paddingBottom: Math.max(edge.bottom, 16) + 8 }}>
        <Image source={require("../../../assets/steps-waves.png")} style={{ position: "absolute", bottom: 0, width: "100%", height: 190 }} resizeMode="stretch" accessible={false} />
        <View style={{ flexGrow: 1, width: "100%", maxWidth: 480, alignSelf: "center", paddingHorizontal: 18, gap: 20 }}>
          <View style={{ minHeight: 48, justifyContent: "center" }}>
            <Dots at={1} of={2} />
            <Pressable accessibilityRole="button" onPress={signUp} style={({ pressed }) => [look.skip, pressed && { backgroundColor: colors.bg2 }]}>
              <T color="#16429a" style={{ fontSize: 16 }}>Skip</T>
            </Pressable>
          </View>

          <View style={{ alignItems: "center" }}>
            <T size="title" maxFontSizeMultiplier={1.3} accessibilityLabel="Get your calls done in 3 simple steps" style={{ textAlign: "center" }}>
              Get Your Calls Done{"\n"}in <T size="title" maxFontSizeMultiplier={1.3} color={colors.primary}>3 Simple Steps</T>
            </T>
            <Image source={require("../../../assets/steps-underline.png")} style={{ width: 150, height: 8, marginLeft: 12 }} accessible={false} />
            <T color={colors.muted} style={{ marginTop: 8, textAlign: "center", maxWidth: 270 }}>Plan, translate and make calls with confidence.</T>
          </View>

          <View style={{ flexGrow: 1, justifyContent: "space-evenly", gap: 12 }}>
            {STEPS.map(([art, title, text], i) => (
              <View key={title} accessible accessibilityLabel={`Step ${i + 1}. ${title}. ${text}`} style={look.card}>
                <Image source={art} style={{ width: 112, height: 89 }} />
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <View style={look.number}><T size="strong" maxFontSizeMultiplier={1.1} color={colors.primary} style={{ fontSize: 15, lineHeight: 20 }}>{i + 1}</T></View>
                    <T size="strong" style={{ flex: 1, fontSize: 16, lineHeight: 21 }}>{title}</T>
                  </View>
                  <T size="small" color={colors.muted} style={{ fontSize: 14, lineHeight: 19 }}>{text}</T>
                </View>
              </View>
            ))}
          </View>
          <View style={{ paddingTop: 12 }}><Forward text="Next" onPress={signUp} /></View>
        </View>
      </ScrollView>
    </View>
  );
}

const look = StyleSheet.create({
  skip: { position: "absolute", right: 0, minHeight: 44, minWidth: 64, paddingHorizontal: 14, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: colors.white, boxShadow: "0 2px 10px rgba(41, 68, 136, 0.07)" },
  card: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 112, paddingLeft: 10, paddingRight: 14, paddingVertical: 10, borderRadius: 22, backgroundColor: "rgba(255, 255, 255, 0.78)", boxShadow: "0 6px 20px rgba(41, 100, 200, 0.08)" },
  number: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "#c3dcfb" },
});

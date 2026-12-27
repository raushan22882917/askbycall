import { router } from "expo-router";
import { Image, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Dots, Forward } from "@/components/Intro";
import { colors, Notice, T } from "@/components/ui";
import { useSession } from "@/lib/session";

const FEATURES = [
  [require("../../../assets/icon-translate.png"), "Translate\nYour Call"],
  [require("../../../assets/icon-script.png"), "Get a\nReady Script"],
  [require("../../../assets/icon-practice.png"), "Practice\nwith AI"],
] as const;

export default function Welcome() {
  const { note } = useSession();
  const edge = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const emblem = Math.min(196, height * 0.24);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Image source={require("../../../assets/welcome-back.png")} style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]} resizeMode="stretch" accessible={false} />
      {/* Scrolls only when the phone is small or the text is set large. */}
      <ScrollView bounces={false} contentContainerStyle={{ flexGrow: 1, paddingTop: edge.top, paddingBottom: Math.max(edge.bottom, 16) + 8 }}>
        <View style={{ flexGrow: 1, justifyContent: "space-evenly", alignItems: "center", paddingBottom: 72, gap: 20 }}>
          <Image source={require("../../../assets/waves.png")} style={{ position: "absolute", bottom: -72, width, height: Math.min(width, 640) * 0.388 }} resizeMode="stretch" accessible={false} />

          <View style={{ alignItems: "center" }}>
            <Image source={require("../../../assets/emblem.png")} style={{ width: emblem, height: emblem }} accessible={false} />
            <View accessible accessibilityRole="header" accessibilityLabel="AskByCall" style={{ flexDirection: "row", marginTop: 4 }}>
              <T maxFontSizeMultiplier={1.1} color={colors.primary} style={look.name}>AskBy</T>
              <T maxFontSizeMultiplier={1.1} color="#213a63" style={look.name}>Call</T>
              <Image source={require("../../../assets/marks.png")} style={{ position: "absolute", right: -26, top: -20, width: 30, height: 29 }} />
            </View>
            <View style={{ marginTop: 2, marginHorizontal: 24 }}>
              <T maxFontSizeMultiplier={1.3} style={{ fontSize: 20, lineHeight: 27, textAlign: "center" }}>Finish the calls you keep avoiding</T>
              <Image source={require("../../../assets/underline.png")} style={{ alignSelf: "flex-end", marginRight: 6, marginTop: 4, width: 94, height: 10 }} accessible={false} />
            </View>
          </View>

          <View style={{ flexDirection: "row", width: "100%", maxWidth: 440, paddingHorizontal: 12 }}>
            {FEATURES.map(([icon, label], i) => (
              <View key={label} style={{ flex: 1, alignItems: "center", gap: 8 }}>
                {i > 0 && <View style={look.divider} />}
                <View style={look.tile}><Image source={icon} style={{ width: 28, height: 28 }} accessible={false} /></View>
                <T size="small" maxFontSizeMultiplier={1.3} accessibilityLabel={label.replace("\n", " ")} style={{ textAlign: "center", lineHeight: 19 }}>{label}</T>
              </View>
            ))}
          </View>
        </View>

        <View style={{ width: "100%", maxWidth: 440, alignSelf: "center", paddingHorizontal: 32, paddingTop: 16, gap: 12 }}>
          <Notice text={note} />
          <Forward text="Get Started" onPress={() => router.push("/welcome/steps")} />
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/welcome/login", params: { mode: "login" } })} style={({ pressed }) => [look.login, pressed && { backgroundColor: colors.bg2 }]}>
            <T style={{ fontSize: 16 }}>Log In</T>
          </Pressable>
          <Dots at={0} of={2} />
        </View>
      </ScrollView>
    </View>
  );
}

const look = StyleSheet.create({
  name: { fontFamily: "Anek-SemiBold", fontSize: 52, lineHeight: 66, letterSpacing: -0.5 },
  tile: { width: 48, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "#d5e6fb" },
  divider: { position: "absolute", left: 0, top: 18, width: 1, height: 54, backgroundColor: colors.border },
  login: { minHeight: 48, borderRadius: 26, paddingVertical: 8, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#7ba5e4", backgroundColor: "#f7faff" },
});

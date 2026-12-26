import { router, useLocalSearchParams } from "expo-router";
import { type ComponentRef, useRef, useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Forward } from "@/components/Intro";
import { colors, Notice, T } from "@/components/ui";
import { enterWithGoogle, explain } from "@/lib/api";
import { askGoogle, googleReady } from "@/lib/google";
import { useSession } from "@/lib/session";

const MAIL = require("../../../assets/icon-mail.png");
const legal = (page: "terms" | "privacy") => () => router.push({ pathname: "/welcome/legal", params: { page } });

function Way({ icon, text, disabled, onPress }: { icon: number; text: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [look.way, pressed && { backgroundColor: colors.bg2 }]}>
      <Image source={icon} style={{ position: "absolute", left: 26, width: 21, height: 21 }} accessible={false} />
      <T size="strong" style={{ fontSize: 16, lineHeight: 22 }}>{text}</T>
    </Pressable>
  );
}

export default function Login() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const edge = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const box = useRef<ComponentRef<typeof TextInput>>(null);
  // The box keeps its own text, see Field in ui.tsx.
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const session = useSession();
  const emblem = Math.min(96, height * 0.12);

  async function withGoogle() {
    setNote("");
    setBusy(true);
    try {
      const proof = await askGoogle();
      if (proof) session.setMe(await enterWithGoogle(proof));
    } catch (problem) {
      setNote(explain(problem).message);
    }
    setBusy(false);
  }

  function next() {
    const typed = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(typed)) {
      setError("Enter an email address, like name@example.com.");
      box.current?.focus();
      return;
    }
    setError("");
    router.push({ pathname: "/with-email", params: { mode: mode === "login" ? "login" : "new", email: typed } });
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? undefined : "height"}>
      <Image source={require("../../../assets/welcome-back.png")} style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]} resizeMode="stretch" accessible={false} />
      <ScrollView bounces={false} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingTop: edge.top + 4 }}>
        <Image source={require("../../../assets/waves.png")} style={{ position: "absolute", bottom: 0, width, height: 130 }} resizeMode="stretch" accessible={false} />
        <View style={{ flexGrow: 1, width: "100%", maxWidth: 440, alignSelf: "center", justifyContent: "space-evenly", paddingHorizontal: 28, paddingBottom: Math.max(edge.bottom, 16) + 40, gap: 14 }}>
          <View style={{ alignItems: "center" }}>
            <Image source={require("../../../assets/emblem.png")} style={{ width: emblem, height: emblem }} accessible={false} />
            <View accessible accessibilityLabel="AskByCall" style={{ flexDirection: "row" }}>
              <T maxFontSizeMultiplier={1.1} color={colors.primary} style={look.name}>Ask</T>
              <T maxFontSizeMultiplier={1.1} color="#36527f" style={look.name}>By</T>
              <T maxFontSizeMultiplier={1.1} color="#1c3157" style={look.name}>Call</T>
              <Image source={require("../../../assets/marks.png")} style={{ position: "absolute", right: -21, top: -14, width: 23, height: 22 }} />
            </View>
            <T maxFontSizeMultiplier={1.3} style={{ fontSize: 16, lineHeight: 22, textAlign: "center" }}>Finish the calls you keep avoiding</T>
          </View>

          <View style={{ alignItems: "center", gap: 4 }}>
            <T size="title" maxFontSizeMultiplier={1.3} style={{ textAlign: "center" }}>
              Log In or <T size="title" maxFontSizeMultiplier={1.3} color={colors.primary}>Sign Up</T>
            </T>
            <T color={colors.muted} style={{ fontSize: 16, lineHeight: 22, textAlign: "center", maxWidth: 300 }}>Create your account to save calls, reminders and call history.</T>
          </View>

          <View style={{ gap: 10 }}>
            {googleReady && <Way icon={require("../../../assets/icon-google.png")} text={busy ? "Please wait" : "Continue with Google"} disabled={busy} onPress={withGoogle} />}
            <Way icon={MAIL} text="Continue with Email" onPress={() => { setNote(""); box.current?.focus(); }} />
            <Notice text={note} />
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 24 }}>
            <View style={look.line} /><T size="small" color={colors.muted}>Or</T><View style={look.line} />
          </View>

          <View style={{ gap: 12 }}>
            <View style={[look.email, error ? { borderColor: colors.error } : null]}>
              <Image source={MAIL} style={{ width: 21, height: 21 }} accessible={false} />
              <TextInput ref={box} accessibilityLabel="Email" accessibilityHint={error || undefined} placeholder="Enter your email" placeholderTextColor={colors.muted} maxFontSizeMultiplier={1.6}
                onChangeText={setEmail} onSubmitEditing={next} returnKeyType="next" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="username" style={look.input} />
            </View>
            {!!error && <T size="small" color={colors.errorText} accessibilityLiveRegion="polite">{error}</T>}
            <Forward text="Continue" onPress={next} />
          </View>

          <T size="small" color={colors.muted} style={{ fontSize: 14, lineHeight: 22, textAlign: "center" }}>
            By continuing, you agree to our{" "}
            <T size="small" accessibilityRole="link" color={colors.primary} style={look.link} onPress={legal("terms")}>Terms of Service</T>{" \n"}and{" "}
            <T size="small" accessibilityRole="link" color={colors.primary} style={look.link} onPress={legal("privacy")}>Privacy Policy</T>.
          </T>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/welcome"))}
          style={({ pressed }) => [look.back, { top: edge.top + 4 }, pressed && { backgroundColor: colors.bg2 }]}>
          <Image source={require("../../../assets/icon-back.png")} style={{ width: 20, height: 20 }} accessible={false} />
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const look = StyleSheet.create({
  name: { fontFamily: "Anek-SemiBold", fontSize: 38, lineHeight: 46, letterSpacing: -0.4 },
  back: { position: "absolute", left: 18, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: colors.white, boxShadow: "0 2px 10px rgba(41, 68, 136, 0.07)" },
  way: { minHeight: 48, borderRadius: 24, paddingVertical: 8, paddingLeft: 60, paddingRight: 28, alignItems: "center", justifyContent: "center", backgroundColor: colors.white, boxShadow: "0 3px 12px rgba(41, 100, 200, 0.10)" },
  line: { width: 88, height: 1, backgroundColor: colors.border },
  email: { flexDirection: "row", alignItems: "center", paddingLeft: 18, borderWidth: 1, borderRadius: 14, borderColor: "#a9cbf7", backgroundColor: "#edf5fe" },
  input: { flex: 1, minHeight: 50, paddingHorizontal: 14, paddingVertical: 10, fontFamily: "Anek", fontSize: 17, color: colors.text },
  link: { fontSize: 14, lineHeight: 22 },
});

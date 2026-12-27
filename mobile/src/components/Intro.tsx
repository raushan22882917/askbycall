import { router } from "expo-router";
import type { ReactNode } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "./Icon";
import { Press } from "./Motion";
import { colors, T } from "./ui";

/** The blue button of the first screens and of the two assistants. */
export function Forward({ text, onPress, disabled, arrow = true, icon }: { text: string; onPress: () => void; disabled?: boolean; arrow?: boolean; icon?: IconName }) {
  return (
    <Press accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={{
        minHeight: 52, paddingVertical: 8, borderRadius: 26, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12,
        ...(disabled ? { backgroundColor: colors.border } : { backgroundColor: colors.primary, experimental_backgroundImage: "linear-gradient(100deg, #54b0ff 0%, #1d7df5 45%, #0a55de 100%)", boxShadow: "0 8px 20px rgba(29, 101, 229, 0.18)" }),
      }}>
      {icon && <Icon name={icon} size={22} color={disabled ? colors.text2 : colors.white} />}
      <T size="strong" color={disabled ? colors.text2 : colors.white} style={{ fontSize: 18 }}>{text}</T>
      {arrow && !disabled && <Image source={require("../../assets/icon-arrow.png")} style={{ width: 20, height: 20 }} accessible={false} />}
    </Press>
  );
}

/** The page the person is on is a long dot. */
function Dot({ here, past }: { here: boolean; past: boolean }) {
  const move = { duration: 260, reduceMotion: ReduceMotion.System };
  const grow = useAnimatedStyle(() => ({ width: withTiming(here ? 28 : 8, move), backgroundColor: withTiming(here ? colors.primary : past ? "#7fb0f5" : "#c3dcfb", move) }));
  return <Animated.View style={[{ height: 8, borderRadius: 4 }, grow]} />;
}

/** Page dots. "at" counts from 0. */
export const Dots = ({ at, of, name }: { at: number; of: number; name?: string }) => (
  <View accessible accessibilityLabel={`Page ${at + 1} of ${of}${name ? `, ${name}` : ""}`} style={{ flexDirection: "row", justifyContent: "center", gap: 8, paddingVertical: 6 }}>
    {Array.from({ length: of }, (_, i) => <Dot key={i} here={i === at} past={i < at} />)}
  </View>
);

/** The box around the text a person types on the first screens. */
export const soft = { borderRadius: 14, borderColor: "#a9cbf7", backgroundColor: "#edf5fe" };

/** The background, name and Back button that both log in pages share. */
export function FirstPage({ children }: { children: ReactNode }) {
  const edge = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const emblem = Math.min(96, height * 0.12);
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? undefined : "height"}>
      <Image source={require("../../assets/welcome-back.png")} style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]} resizeMode="stretch" accessible={false} />
      <ScrollView bounces={false} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingTop: edge.top + 4 }}>
        <Image source={require("../../assets/waves.png")} style={{ position: "absolute", bottom: 0, width, height: 130 }} resizeMode="stretch" accessible={false} />
        <View style={{ flexGrow: 1, width: "100%", maxWidth: 440, alignSelf: "center", justifyContent: "space-evenly", paddingHorizontal: 28, paddingBottom: Math.max(edge.bottom, 16) + 40, gap: 14 }}>
          <View style={{ alignItems: "center" }}>
            <Image source={require("../../assets/emblem.png")} style={{ width: emblem, height: emblem }} accessible={false} />
            <View accessible accessibilityLabel="AskByCall" style={{ flexDirection: "row" }}>
              <T maxFontSizeMultiplier={1.1} color={colors.primary} style={look.name}>Ask</T>
              <T maxFontSizeMultiplier={1.1} color="#36527f" style={look.name}>By</T>
              <T maxFontSizeMultiplier={1.1} color="#1c3157" style={look.name}>Call</T>
              <Image source={require("../../assets/marks.png")} style={{ position: "absolute", right: -21, top: -14, width: 23, height: 22 }} />
            </View>
            <T maxFontSizeMultiplier={1.3} style={{ fontSize: 16, lineHeight: 22, textAlign: "center" }}>Finish the calls you keep avoiding</T>
          </View>
          {children}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/welcome"))}
          style={({ pressed }) => [look.back, { top: edge.top + 4 }, pressed && { backgroundColor: colors.bg2 }]}>
          <Image source={require("../../assets/icon-back.png")} style={{ width: 20, height: 20 }} accessible={false} />
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const look = StyleSheet.create({
  name: { fontFamily: "Anek-SemiBold", fontSize: 38, lineHeight: 46, letterSpacing: -0.4 },
  back: { position: "absolute", left: 18, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: colors.white, boxShadow: "0 2px 10px rgba(41, 68, 136, 0.07)" },
});

import type { ReactNode, Ref } from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useWindowDimensions, View, type ImageSourcePropType, type ScrollViewInstance } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Press, Rise } from "./Motion";
import { colors, T } from "./ui";

/** One part of the bar at the top. It fills when the person gets there. */
function Piece({ on }: { on: boolean }) {
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: withTiming(on ? 1 : 0, { duration: 320, reduceMotion: ReduceMotion.System }) }] }));
  return <View style={look.piece}><Animated.View style={[look.full, fill]} /></View>;
}

/** A page of the setup, with the background and pictures of the first screens. The steps and the main button always stay in sight. */
export function SetupPage({ page, step, names, art, title, blue, text, onBack, foot, children }: {
  page?: Ref<ScrollViewInstance>; step: number; names: readonly string[]; art?: ImageSourcePropType; title: string; blue: string; text: string; onBack?: () => void; foot: ReactNode; children: ReactNode;
}) {
  const edge = useSafeAreaInsets();
  const { height, fontScale } = useWindowDimensions();
  const tall = height > 720 && height / fontScale > 640; // On a short screen the choices matter more than the picture.
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Image source={require("../../assets/welcome-back.png")} style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]} resizeMode="stretch" accessible={false} />
      <Image source={require("../../assets/waves.png")} style={look.waves} resizeMode="stretch" accessible={false} />
      <View style={[look.width, { gap: 12, paddingTop: edge.top + 4, paddingBottom: 12 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", minHeight: 48 }}>
          <View style={{ width: 48 }}>
            {onBack && <Press deep={0.92} accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={look.back}><Image source={require("../../assets/icon-back.png")} style={{ width: 20, height: 20 }} accessible={false} /></Press>}
          </View>
          <T size="strong" maxFontSizeMultiplier={1.2} style={{ flex: 1, textAlign: "center" }}>{names[step]}</T>
          <T size="small" maxFontSizeMultiplier={1.1} color={colors.text2} style={{ minWidth: 48, textAlign: "right" }} accessibilityLabel={`Step ${step + 1} of ${names.length}`}>{`${step + 1} of ${names.length}`}</T>
        </View>
        <View accessible={false} style={{ flexDirection: "row", gap: 6 }}>{names.map((name, i) => <Piece key={name} on={i <= step} />)}</View>
      </View>
      <ScrollView ref={page} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 8, paddingBottom: 24 }}>
        <View key={step} style={[look.width, { gap: 20 }]}>
          <Rise style={{ alignItems: "center" }}>
            {art && tall && <Image source={art} style={{ width: 128, height: 96, marginBottom: 8 }} resizeMode="contain" accessible={false} />}
            <T size="title" accessibilityRole="header" maxFontSizeMultiplier={1.3} style={{ textAlign: "center" }}>{title} <T size="title" maxFontSizeMultiplier={1.3} color={colors.primary}>{blue}</T></T>
            <Image source={require("../../assets/steps-underline.png")} style={{ width: 130, height: 7 }} accessible={false} />
            <T color={colors.text2} style={{ marginTop: 8, maxWidth: 340, textAlign: "center" }}>{text}</T>
          </Rise>
          <Rise at={2} style={{ gap: 20 }}>{children}</Rise>
        </View>
      </ScrollView>
      <View style={[look.width, { gap: 8, paddingTop: 8, paddingBottom: Math.max(edge.bottom, 12) + 4 }]}>{foot}</View>
    </KeyboardAvoidingView>
  );
}

const look = StyleSheet.create({
  width: { width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 20 },
  waves: { position: "absolute", left: 0, right: 0, bottom: 0, width: "100%", height: 130 },
  back: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: colors.white, boxShadow: "0 2px 10px rgba(41, 68, 136, 0.07)" },
  piece: { flex: 1, height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: "#c3dcfb" },
  full: { flex: 1, borderRadius: 3, backgroundColor: colors.primary, transformOrigin: "left" },
});

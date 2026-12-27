import type { ReactNode, Ref } from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useWindowDimensions, View, type ImageSourcePropType, type ScrollViewInstance } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "./Icon";
import { Press, Rise } from "./Motion";
import { colors, T } from "./ui";

/** The line to the next step is drawn when the step before it is done. */
function Line({ on }: { on: boolean }) {
  const draw = useAnimatedStyle(() => ({ transform: [{ scaleX: withTiming(on ? 1 : 0, { duration: 320, reduceMotion: ReduceMotion.System }) }] }));
  return <View style={look.line}><Animated.View style={[look.drawn, draw]} /></View>;
}

/** A page of the setup, with the background and pictures of the first screens. The steps and the buttons always stay in sight. */
export function SetupPage({ page, step, names, art, title, text, onBack, onLeave, note, foot, under, children }: {
  page?: Ref<ScrollViewInstance>; step: number; names: readonly string[]; art?: ImageSourcePropType; title: string; text: string; onBack?: () => void; /** Shown instead of Back on the first page. */ onLeave?: () => void;
  /** What went wrong. */ note?: ReactNode; /** The main button. */ foot: ReactNode; /** A small link below the buttons. */ under?: ReactNode; children: ReactNode;
}) {
  const edge = useSafeAreaInsets();
  const { height, fontScale } = useWindowDimensions();
  const tall = height > 720 && height / fontScale > 640; // On a short screen the choices matter more than the picture.
  const middle = art ? "center" : "left";
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Image source={require("../../assets/welcome-back.png")} style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]} resizeMode="stretch" accessible={false} />
      <Image source={require("../../assets/waves.png")} style={look.waves} resizeMode="stretch" accessible={false} />
      <View style={[look.width, { gap: 10, paddingTop: edge.top + 4, paddingBottom: 10 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", minHeight: 48 }}>
          <View style={{ width: 52 }}>
            {onLeave && <Press deep={0.92} accessibilityRole="button" accessibilityLabel="Log out" onPress={onLeave} style={look.round}><Icon name="logout" size={20} color={colors.text} /></Press>}
            {onBack && <Press deep={0.92} accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={look.round}><Image source={require("../../assets/icon-back.png")} style={{ width: 20, height: 20 }} accessible={false} /></Press>}
          </View>
          <View accessible accessibilityLabel="AskByCall" style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
            <Image source={require("../../assets/emblem.png")} style={{ width: 36, height: 36 }} accessible={false} />
            <T size="heading" maxFontSizeMultiplier={1.1}>AskByCall</T>
          </View>
          <T size="small" maxFontSizeMultiplier={1.1} color={colors.text2} style={{ width: 52, textAlign: "right" }}>{`${step + 1} of ${names.length}`}</T>
        </View>
        <View accessible accessibilityLabel={`Step ${step + 1} of ${names.length}, ${names[step]}`} style={{ flexDirection: "row" }}>
          {names.map((name, i) => (
            <View key={name} style={{ flex: 1, alignItems: "center" }}>
              {i > 0 && <Line on={i <= step} />}
              <View style={[look.number, i <= step && { backgroundColor: colors.primary }]}>
                {i < step ? <Icon name="tick" size={17} color={colors.white} /> : <T size="strong" maxFontSizeMultiplier={1.1} color={i === step ? colors.white : "#16429a"} style={{ fontSize: 15, lineHeight: 20 }}>{i + 1}</T>}
              </View>
            </View>
          ))}
        </View>
      </View>
      <ScrollView ref={page} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 8, paddingBottom: 24 }}>
        <View key={step} style={[look.width, { gap: 18 }]}>
          <Rise style={{ alignItems: art ? "center" : "flex-start" }}>
            {art && tall && <Image source={art} style={{ width: 129, height: 90, marginBottom: 4 }} resizeMode="contain" accessible={false} />}
            <T size="title" accessibilityRole="header" maxFontSizeMultiplier={1.3} style={{ fontSize: 27, lineHeight: 34, textAlign: middle }}>{title}</T>
            <T color={colors.text2} style={{ marginTop: 4, textAlign: middle }}>{text}</T>
          </Rise>
          <Rise at={2} style={{ gap: 18 }}>{children}</Rise>
        </View>
      </ScrollView>
      <View style={[look.width, { gap: 6, paddingTop: 8, paddingBottom: Math.max(edge.bottom, 12) + 6 }]}>
        {note}
        <View style={{ flexDirection: "row", gap: 12 }}>
          {onBack && <Press accessibilityRole="button" onPress={onBack} style={look.back}><Image source={require("../../assets/icon-back.png")} style={{ width: 18, height: 18 }} accessible={false} /><T size="strong" maxFontSizeMultiplier={1.2}>Back</T></Press>}
          <View style={{ flex: 1 }}>{foot}</View>
        </View>
        {under}
      </View>
    </KeyboardAvoidingView>
  );
}

const look = StyleSheet.create({
  width: { width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 18 },
  waves: { position: "absolute", left: 0, right: 0, bottom: 0, width: "100%", height: 110 },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: colors.white, boxShadow: "0 2px 10px rgba(41, 68, 136, 0.07)" },
  back: { minHeight: 52, paddingHorizontal: 20, borderRadius: 26, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.white, boxShadow: "0 2px 10px rgba(41, 68, 136, 0.1)" },
  line: { position: "absolute", top: 15, left: "-50%", right: "50%", marginHorizontal: 20, height: 2, borderRadius: 1, overflow: "hidden", backgroundColor: "#c3dcfb" },
  drawn: { flex: 1, backgroundColor: colors.primary, transformOrigin: "left" },
  number: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: "#c3dcfb" },
});

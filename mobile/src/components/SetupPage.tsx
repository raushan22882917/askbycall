import { useEffect, useState, type ReactNode, type Ref } from "react";
import { Image, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useWindowDimensions, View, type ImageSourcePropType, type ScrollViewInstance } from "react-native";
import { GestureDetector, GestureHandlerRootView, usePanGesture } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "./Icon";
import { Dots } from "./Intro";
import { Press, Rise } from "./Motion";
import { colors, Must, Swiped, T } from "./ui";

/** A page of the setup, with the background and pictures of the first screens. The dots and the buttons always stay in sight, and the pages can be swiped. */
export function SetupPage({ page, step, names, side, art, tag, must, title, text, onBack, onNext, onLeave, note, foot, under, children }: {
  page?: Ref<ScrollViewInstance>; step: number; names: readonly string[]; /** Where this page comes in from: 1 right, -1 left. */ side: number; art?: ImageSourcePropType; /** Small words above the title. */ tag?: string; /** The whole page is required, or optional. */ must?: boolean; title: string; text: string; onBack?: () => void; /** A swipe to the left. */ onNext?: () => void; /** Shown instead of Back on the first page. */ onLeave?: () => void;
  /** What went wrong. */ note?: ReactNode; /** The main button. */ foot: ReactNode; /** A small link below the buttons. */ under?: ReactNode; children: ReactNode;
}) {
  const edge = useSafeAreaInsets();
  const { height, fontScale } = useWindowDimensions();
  const tall = height > 720 && height / fontScale > 640; // On a short screen the choices matter more than the picture.
  const middle = art ? "center" : "left";
  const [typing, setTyping] = useState(false); // The keyboard is open, so space is short.
  useEffect(() => {
    const both = [Keyboard.addListener("keyboardDidShow", () => setTyping(true)), Keyboard.addListener("keyboardDidHide", () => setTyping(false))];
    return () => both.forEach((one) => one.remove());
  }, []);
  // Only a clear move to the side is a swipe, and never while someone is typing.
  const swipe = usePanGesture({
    runOnJS: true, maxPointers: 1, activeOffsetX: [-24, 24], failOffsetY: [-16, 16],
    onDeactivate: ({ translationX: far, canceled }) => {
      if (canceled || Keyboard.isVisible()) return;
      if (far > 64) onBack?.();
      else if (far < -64) onNext?.();
    },
  });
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
          <View style={{ width: 52 }} />
        </View>
      </View>
      <GestureHandlerRootView style={{ flex: 1 }}><GestureDetector gesture={swipe}><View collapsable={false} style={{ flex: 1 }}>
        <ScrollView ref={page} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 8, paddingBottom: 24 }}>
          <View key={title} style={[look.width, { gap: 18 }]}>
            <Rise side={side} style={{ alignItems: art ? "center" : "flex-start" }}>
              {art && tall && <Image source={art} style={{ width: 129, height: 90, marginBottom: 4 }} resizeMode="contain" accessible={false} />}
              {must !== undefined && <View style={{ marginBottom: 6, alignSelf: art ? "center" : "flex-start" }}><Must yes={must} /></View>}
              {!!tag && <T size="strong" color="#16429a" maxFontSizeMultiplier={1.3}>{tag}</T>}
              <T size="title" accessibilityRole="header" maxFontSizeMultiplier={1.3} style={{ fontSize: 27, lineHeight: 34, textAlign: middle }}>{title}</T>
              <T color={colors.text2} style={{ marginTop: 4, textAlign: middle }}>{text}</T>
            </Rise>
            <Rise at={1} side={side} style={{ gap: 18 }}><Swiped value={true}>{children}</Swiped></Rise>
          </View>
        </ScrollView>
      </View></GestureDetector></GestureHandlerRootView>
      <View style={[look.width, { gap: 6, paddingTop: 8, paddingBottom: Math.max(edge.bottom, 12) + 6 }]}>
        <Dots at={step} of={names.length} name={names[step]} />
        {note}
        <View style={{ flexDirection: "row", gap: 12 }}>
          {onBack && <Press accessibilityRole="button" onPress={onBack} style={look.back}><Image source={require("../../assets/icon-back.png")} style={{ width: 18, height: 18 }} accessible={false} /><T size="strong" maxFontSizeMultiplier={1.2}>Back</T></Press>}
          <View style={{ flex: 1 }}>{foot}</View>
        </View>
        {!typing && under}
      </View>
    </KeyboardAvoidingView>
  );
}

const look = StyleSheet.create({
  width: { width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 18 },
  waves: { position: "absolute", left: 0, right: 0, bottom: 0, width: "100%", height: 110 },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: colors.white, boxShadow: "0 2px 10px rgba(41, 68, 136, 0.07)" },
  back: { minHeight: 52, paddingHorizontal: 20, borderRadius: 26, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.white, boxShadow: "0 2px 10px rgba(41, 68, 136, 0.1)" },
});

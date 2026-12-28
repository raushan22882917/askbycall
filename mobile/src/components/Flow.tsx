import { Children, type ReactNode, type Ref } from "react";
import { Pressable, Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, View, type ScrollViewInstance } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, withTiming, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "./Icon";
import { Press } from "./Motion";
import { colors, T } from "./ui";

/** The pages of the two assistants: a round back button, the title in the middle, and the main button always in reach. */
export function Flow({ title, onBack, side, foot, page, children }: { title: string; onBack?: () => void; side?: ReactNode; foot: ReactNode; page?: Ref<ScrollViewInstance>; children: ReactNode }) {
  const edge = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Image source={require("../../assets/setup-wave.png")} style={look.wave} resizeMode="stretch" accessible={false} />
      <ScrollView ref={page} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: edge.top + 8, paddingBottom: 24, paddingHorizontal: 16 }}>
        <View style={look.page}>
          <View style={look.head}>
            {!onBack ? <View style={{ width: 48 }} /> : <Press deep={0.92} accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={look.round}><View style={{ transform: [{ scaleX: -1 }] }}><Icon name="arrow" size={20} color={colors.text} /></View></Press>}
            <T size="heading" maxFontSizeMultiplier={1.2} style={{ flex: 1, textAlign: "center" }}>{title}</T>
            <View style={{ minWidth: 48, alignItems: "flex-end" }}>{side}</View>
          </View>
          {children}
        </View>
      </ScrollView>
      {/* The page scrolls behind the clock and the battery sign, so they stay readable. */}
      <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: edge.top, backgroundColor: colors.bg }} />
      <View style={{ width: "100%", maxWidth: 640, alignSelf: "center", gap: 8, paddingHorizontal: 16, paddingTop: 8, paddingBottom: Math.max(edge.bottom, 12) + 4 }}>{foot}</View>
    </KeyboardAvoidingView>
  );
}

/** The line to a step is full when the person is there, and half drawn when it is the next one. */
function Line({ drawn }: { drawn: number }) {
  const draw = useAnimatedStyle(() => ({ transform: [{ scaleX: withTiming(drawn, { duration: 320, reduceMotion: ReduceMotion.System }) }] }));
  return <View style={look.line}><Animated.View style={[look.drawn, draw]} /></View>;
}

export const Steps = ({ names, at }: { names: readonly string[]; at: number }) => (
  <View accessible accessibilityLabel={`Step ${at + 1} of ${names.length}, ${names[at]}`} style={{ flexDirection: "row" }}>
    {names.map((name, i) => (
      <View key={name} style={{ flex: 1, alignItems: "center", gap: 6 }}>
        {i > 0 && <Line drawn={i <= at ? 1 : i === at + 1 ? 0.55 : 0} />}
        <View style={[look.number, i <= at && { backgroundColor: colors.primary }]}>
          {i < at ? <Animated.View entering={ZoomIn.springify().damping(14).stiffness(260).reduceMotion(ReduceMotion.System)}><Icon name="tick" size={18} color={colors.white} /></Animated.View> : <T size="strong" maxFontSizeMultiplier={1.1} color={i === at ? colors.white : colors.text} style={{ fontSize: 15, lineHeight: 20 }}>{i + 1}</T>}
        </View>
        <T size={i === at ? "strong" : "small"} maxFontSizeMultiplier={1.1} numberOfLines={1} style={{ fontSize: 14, lineHeight: 19 }}>{name}</T>
      </View>
    ))}
  </View>
);

export const Part = ({ icon, title, side, children }: { icon: IconName; title: string; /** A small button next to the title. */ side?: ReactNode; children: ReactNode }) => (
  <View style={[box.card, { gap: 16 }]}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Icon name={icon} /><T size="heading" style={{ flex: 1 }}>{title}</T>{side}</View>
    {children}
  </View>
);

/** One of a few choices, with an icon and what it means. */
export const Option = ({ icon, title, text, on, missing, onPress }: { /** Nothing was chosen, but it must be. */ missing?: boolean; icon: IconName; title: string; text: string; on: boolean; onPress: () => void }) => (
  <Press accessibilityRole="radio" accessibilityLabel={`${title}. ${text}`} accessibilityState={{ checked: on }} onPress={onPress} style={[box.card, look.option, missing && { borderColor: colors.error }, on && look.chosen]}>
    <View style={[box.badge, on && { backgroundColor: colors.white }]}><Icon name={icon} /></View>
    <View style={{ flex: 1 }}><T size="strong">{title}</T><T size="small" color={colors.text2}>{text}</T></View>
    <View style={[look.radio, on && { borderColor: colors.primary }]}>{on && <View style={look.dot} />}</View>
  </Press>
);

/** The whole row can be tapped, because a switch alone is small. */
export const Toggle = ({ text, on, onChange }: { text: string; on: boolean; onChange: (on: boolean) => void }) => (
  <Pressable accessibilityRole="switch" accessibilityLabel={text} accessibilityState={{ checked: on }} onPress={() => onChange(!on)} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 56, paddingVertical: 6 }}>
    <T style={{ flex: 1 }}>{text}</T>
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants"><Switch trackColor={{ true: colors.primary, false: colors.border }} thumbColor={colors.white} value={on} /></View>
  </Pressable>
);

/** Rows that belong together share one card, with a thin line between them. */
export const Group = ({ children }: { children: ReactNode }) => (
  <View style={[box.card, { paddingVertical: 4, paddingHorizontal: 12 }]}>
    {Children.toArray(children).map((child, i) => <View key={i} style={i > 0 && look.next}>{child}</View>)}
  </View>
);

export const box = StyleSheet.create({
  card: { padding: 16, borderRadius: 24, borderWidth: 1, borderColor: colors.white, backgroundColor: colors.card, boxShadow: "0 2px 12px rgba(41, 68, 136, 0.06)" },
  badge: { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg2 },
});

const look = StyleSheet.create({
  option: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 20, borderWidth: 1.5, borderColor: "transparent" },
  chosen: { borderColor: colors.primary, backgroundColor: "#e3eefe" },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary },
  wave: { position: "absolute", left: 0, right: 0, bottom: 0, width: "100%", height: 90 },
  page: { width: "100%", maxWidth: 640, alignSelf: "center", gap: 20 },
  head: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48 },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: colors.card, boxShadow: "0 2px 12px rgba(41, 68, 136, 0.06)" },
  next: { borderTopWidth: 1, borderTopColor: colors.bg2 },
  line: { position: "absolute", top: 15, left: "-50%", right: "50%", marginHorizontal: 20, height: 2, borderRadius: 1, overflow: "hidden", backgroundColor: colors.border },
  drawn: { flex: 1, backgroundColor: colors.primary, transformOrigin: "left" },
  number: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: "#d5e4fc" },
});

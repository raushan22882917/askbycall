import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { box } from "./Flow";
import { colors } from "./ui";

/** The shape of the list that is on its way, so the page does not jump when it arrives. */
export function Skeleton({ rows = 3 }: { rows?: number }) {
  const still = useReducedMotion();
  const dim = useSharedValue(1);
  useEffect(() => { if (!still) dim.set(withRepeat(withTiming(0.5, { duration: 800 }), -1, true)); }, [still, dim]);
  const breathe = useAnimatedStyle(() => ({ opacity: dim.get() }));
  return (
    <Animated.View accessible accessibilityLabel="Loading" accessibilityRole="progressbar" style={[box.card, { paddingVertical: 4 }, breathe]}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={[look.row, i > 0 && look.line]}>
          <View style={look.badge} />
          <View style={{ flex: 1, gap: 8 }}><View style={[look.bar, { width: "55%" }]} /><View style={[look.bar, { width: "85%", height: 10 }]} /></View>
        </View>
      ))}
    </Animated.View>
  );
}

const look = StyleSheet.create({
  row: { minHeight: 80, flexDirection: "row", alignItems: "center", gap: 12 },
  line: { borderTopWidth: 1, borderTopColor: colors.bg2 },
  badge: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.bg2 },
  bar: { height: 14, borderRadius: 7, backgroundColor: colors.bg2 },
});

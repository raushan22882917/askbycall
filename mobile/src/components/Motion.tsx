import { useEffect, type ReactNode, type Ref } from "react";
import { Pressable, type PressableProps, type StyleProp, type ViewInstance, type ViewStyle } from "react-native";
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSpring, withTiming } from "react-native-reanimated";

/** One spring for the whole app: quick, and it hardly swings past its end. */
export const SPRING = { damping: 22, stiffness: 260, mass: 0.8, reduceMotion: ReduceMotion.System } as const;
const Touch = Animated.createAnimatedComponent(Pressable);

/** Everything that can be tapped gives way a little under the finger. */
export function Press({ style, deep = 0.97, onPressIn, onPressOut, ...rest }: Omit<PressableProps, "style"> & { style?: StyleProp<ViewStyle>; deep?: number; ref?: Ref<ViewInstance> }) {
  const still = useReducedMotion();
  const down = useSharedValue(0);
  const give = useAnimatedStyle(() => ({ opacity: 1 - down.get() * (still ? 0.25 : 0.08), transform: [{ scale: still ? 1 : 1 - down.get() * (1 - deep) }] }));
  return (
    <Touch {...rest} onPressIn={(event) => { down.set(withTiming(1, { duration: 90 })); onPressIn?.(event); }} onPressOut={(event) => { down.set(withSpring(0, SPRING)); onPressOut?.(event); }} style={[style, give]} />
  );
}

/** The parts of a page come in one after the other, once: from below, or with "side" from the right (1) or the left (-1). Only the look moves: an entering animation would also hold on to the old height when the content changes meanwhile, and taps below it were lost. */
export function Rise({ at = 0, side = 0, style, children }: { at?: number; side?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const still = useReducedMotion();
  const shown = useSharedValue(still ? 1 : 0);
  useEffect(() => { shown.set(withDelay(Math.min(at, 6) * 45, withTiming(1, { duration: 280, easing: Easing.out(Easing.cubic) }))); }, [at, shown]);
  const come = useAnimatedStyle(() => ({ opacity: shown.get(), transform: side ? [{ translateX: 56 * side * (1 - shown.get()) }] : [{ translateY: 14 * (1 - shown.get()) }] }));
  return <Animated.View style={[style, come]}>{children}</Animated.View>;
}

/** A ring that leaves the robot while the line is open. It stands still when the phone asks for less motion. */
export function Ring({ size, wait = 0, on, color }: { size: number; wait?: number; on: boolean; color: string }) {
  const still = useReducedMotion();
  const out = useSharedValue(0);
  useEffect(() => {
    if (on && !still) out.set(withDelay(wait, withRepeat(withTiming(1, { duration: 2200, easing: Easing.out(Easing.quad) }), -1)));
    else { cancelAnimation(out); out.set(withTiming(0, { duration: 200 })); }
    return () => cancelAnimation(out);
  }, [on, still, out, wait]);
  const move = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - out.get()), transform: [{ scale: 1 + out.get() * 0.42 }] }));
  return <Animated.View pointerEvents="none" style={[{ position: "absolute", width: size, height: size, borderRadius: size / 2, backgroundColor: color }, move]} />;
}

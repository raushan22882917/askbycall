import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View, type LayoutRectangle, type ScrollViewInstance } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { Icon, type IconName } from "./Icon";
import { SPRING } from "./Motion";
import { colors, T } from "./ui";

/** Moves the marker under the chosen one. The first time it is simply there. */
export function useMarker(place: LayoutRectangle | undefined) {
  const x = useSharedValue(0), width = useSharedValue(0), seen = useRef(false);
  useEffect(() => {
    if (!place) return;
    x.set(seen.current ? withSpring(place.x, SPRING) : place.x);
    width.set(seen.current ? withSpring(place.width, SPRING) : place.width);
    seen.current = true;
  }, [place, x, width]);
  return useAnimatedStyle(() => ({ width: width.get(), transform: [{ translateX: x.get() }] }));
}

type Option<K> = { key: K; text: string; icon?: [IconName, string] };
/** One choice out of a few. It scrolls sideways when there is no room. */
export function Segments<K extends string>({ options, value, onChange, edge = 20 }: { options: Option<K>[]; value: K; onChange: (value: K) => void; edge?: number }) {
  const [places, setPlaces] = useState<Partial<Record<K, LayoutRectangle>>>({});
  const list = useRef<ScrollViewInstance>(null);
  const place = places[value];
  const marker = useMarker(place);
  useEffect(() => { if (place) list.current?.scrollTo({ x: Math.max(0, place.x - 72), animated: true }); }, [place]);
  return (
    <ScrollView ref={list} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -edge }} contentContainerStyle={{ paddingHorizontal: edge }}>
      <View accessibilityRole="radiogroup" style={look.track}>
        {place && <Animated.View pointerEvents="none" style={[look.marker, marker]} />}
        {options.map(({ key, text, icon }) => {
          const on = key === value;
          return (
            <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={text} onPress={() => onChange(key)} style={look.one}
              onLayout={({ nativeEvent: { layout } }) => setPlaces((all) => ({ ...all, [key]: layout }))}>
              {icon && <Icon name={icon[0]} size={16} color={on ? colors.white : icon[1]} />}
              <T size="strong" maxFontSizeMultiplier={1.2} color={on ? colors.white : colors.text2} style={{ fontSize: 14, lineHeight: 20 }}>{text}</T>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const look = StyleSheet.create({
  track: { flexDirection: "row", padding: 4, borderRadius: 28, backgroundColor: colors.bg2 },
  marker: { position: "absolute", left: 0, top: 4, bottom: 4, borderRadius: 24, backgroundColor: colors.primary },
  one: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 14 },
});

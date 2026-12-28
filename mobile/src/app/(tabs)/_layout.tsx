import { router } from "expo-router";
import { Tabs, type BottomTabBarProps } from "expo-router/js-tabs";
import { useEffect, useState } from "react";
import { Keyboard, Pressable, StyleSheet, View, type LayoutRectangle } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "@/components/Icon";
import { Press } from "@/components/Motion";
import { useMarker } from "@/components/Segments";
import { colors, T } from "@/components/ui";
import { useSession } from "@/lib/session";
import { spot } from "@/lib/tour";

const PLACES: Record<string, [IconName, string]> = { index: ["home", "Home"], calls: ["call", "Calls"], tasks: ["calendar", "Tasks"], profile: ["person", "Profile"] };

function Bar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { state: login } = useSession();
  const edge = useSafeAreaInsets();
  const [typing, setTyping] = useState(false);
  const [places, setPlaces] = useState<Record<number, LayoutRectangle>>({});
  const place = places[state.index];
  const marker = useMarker(place);
  useEffect(() => {
    const on = [Keyboard.addListener("keyboardDidShow", () => setTyping(true)), Keyboard.addListener("keyboardDidHide", () => setTyping(false))];
    return () => on.forEach((one) => one.remove());
  }, []);
  if (login !== "in" || typing) return null;

  const tabs = state.routes.map((route, i) => {
    const [icon, label] = PLACES[route.name];
    const here = state.index === i;
    const color = here ? colors.primary : colors.muted;
    const go = () => {
      const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
      if (!here && !event.defaultPrevented) navigateToTab(route.key);
    };
    return (
      <Pressable key={route.key} ref={route.name === "calls" || route.name === "profile" ? spot(route.name) : undefined} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: here }} onPress={go} style={look.tab} onLayout={({ nativeEvent: { layout } }) => setPlaces((all) => ({ ...all, [i]: layout }))}>
        <Icon name={icon} color={color} />
        <T size={here ? "strong" : "body"} maxFontSizeMultiplier={1.2} color={color} style={{ fontSize: 13, lineHeight: 18 }}>{label}</T>
      </Pressable>
    );
  });
  // The wrapper is taller than the bar, so the whole round button can be touched.
  return (
    <View pointerEvents="box-none" style={look.wrap}>
      <View style={[look.bar, { paddingBottom: Math.max(edge.bottom, 8) }]}>
        {place && <Animated.View pointerEvents="none" style={[look.marker, marker]} />}
        {tabs.slice(0, 2)}
        <View style={{ width: 68 }} />
        {tabs.slice(2)}
      </View>
      <Press ref={spot("add")} deep={0.92} accessibilityRole="button" accessibilityLabel="Create a task" onPress={() => router.push({ pathname: "/assistant/outgoing", params: { mode: "new" } })} style={look.add}>
        <Icon name="add" size={30} color={colors.white} />
      </Press>
    </View>
  );
}

export default function Layout() {
  return (
    <Tabs tabBar={(props) => <Bar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="calls" />
      <Tabs.Screen name="tasks" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

const look = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: 20, alignItems: "center" },
  bar: { width: "100%", flexDirection: "row", justifyContent: "center", gap: 4, paddingTop: 8, paddingHorizontal: 12, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.card, boxShadow: "0 -4px 20px rgba(41, 68, 136, 0.12)" },
  marker: { position: "absolute", left: 0, top: 8, height: 56, borderRadius: 20, backgroundColor: colors.bg2 },
  tab: { flex: 1, maxWidth: 110, height: 56, borderRadius: 20, alignItems: "center", justifyContent: "center", gap: 2 },
  add: {
    position: "absolute", top: 0, width: 60, height: 60, borderRadius: 30, borderWidth: 3, borderColor: colors.white, alignItems: "center", justifyContent: "center",
    backgroundColor: colors.primary, experimental_backgroundImage: "linear-gradient(145deg, #3a9bff 0%, #1d65e5 55%, #3b45e0 100%)", boxShadow: "0 6px 16px rgba(29, 101, 229, 0.28)",
  },
});

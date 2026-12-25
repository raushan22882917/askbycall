import { router } from "expo-router";
import { Tabs, type BottomTabBarProps } from "expo-router/js-tabs";
import { useEffect, useState } from "react";
import { Keyboard, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "@/components/Icon";
import { colors, T } from "@/components/ui";
import { useSession } from "@/lib/session";

const PLACES: Record<string, [IconName, string]> = { index: ["home", "Home"], calls: ["call", "Calls"], tasks: ["calendar", "Tasks"], profile: ["person", "Profile"] };

function Bar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { state: login } = useSession();
  const edge = useSafeAreaInsets();
  const [typing, setTyping] = useState(false);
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
      <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: here }} onPress={go} style={[look.tab, here && { backgroundColor: colors.bg2 }]}>
        <Icon name={icon} color={color} />
        <T size={here ? "strong" : "body"} maxFontSizeMultiplier={1.2} color={color} style={{ fontSize: 13, lineHeight: 18 }}>{label}</T>
      </Pressable>
    );
  });
  // The wrapper is taller than the bar, so the whole round button can be touched.
  return (
    <View pointerEvents="box-none" style={look.wrap}>
      <View style={[look.bar, { paddingBottom: Math.max(edge.bottom, 8) }]}>
        {tabs.slice(0, 2)}
        <View style={{ width: 68 }} />
        {tabs.slice(2)}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Create a task" onPress={() => router.push({ pathname: "/assistant/outgoing", params: { mode: "new" } })} style={({ pressed }) => [look.add, { opacity: pressed ? 0.88 : 1 }]}>
        <Icon name="add" size={30} color={colors.white} />
      </Pressable>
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
  tab: { flex: 1, maxWidth: 110, minHeight: 56, borderRadius: 16, alignItems: "center", justifyContent: "center", gap: 2 },
  add: {
    position: "absolute", top: 0, width: 60, height: 60, borderRadius: 30, borderWidth: 3, borderColor: colors.white, alignItems: "center", justifyContent: "center",
    backgroundColor: colors.primary, experimental_backgroundImage: "linear-gradient(145deg, #3a9bff 0%, #1d65e5 55%, #3b45e0 100%)", boxShadow: "0 6px 16px rgba(29, 101, 229, 0.28)",
  },
});

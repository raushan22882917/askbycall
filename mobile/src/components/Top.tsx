import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon, type IconName } from "./Icon";
import { colors } from "./ui";

/** The round buttons at the top of a page. */
export const Round = ({ icon, label, onPress, dot }: { icon: IconName; label: string; onPress: () => void; dot?: boolean }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [look.round, pressed && { opacity: 0.7 }]}>
    <Icon name={icon} color={colors.text} size={22} />{dot && <View style={look.dot} />}
  </Pressable>
);
export const Bell = ({ waiting }: { waiting: number }) => <Round icon="bell" dot={waiting > 0} label={waiting ? `Things to do, ${waiting}` : "Things to do"} onPress={() => router.navigate({ pathname: "/tasks", params: { show: "follow" } })} />;

const look = StyleSheet.create({
  round: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: colors.card, boxShadow: "0 4px 14px rgba(41, 68, 136, 0.08)" },
  dot: { position: "absolute", top: 11, right: 12, width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: colors.card, backgroundColor: colors.error },
});

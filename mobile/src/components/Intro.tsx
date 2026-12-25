import { Image, Pressable, View } from "react-native";
import { Icon, type IconName } from "./Icon";
import { colors, T } from "./ui";

/** The blue button of the first screens and of the two assistants. */
export function Forward({ text, onPress, disabled, arrow = true, icon }: { text: string; onPress: () => void; disabled?: boolean; arrow?: boolean; icon?: IconName }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 52, paddingVertical: 8, borderRadius: 26, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, opacity: pressed ? 0.88 : 1,
        ...(disabled ? { backgroundColor: colors.border } : { backgroundColor: colors.primary, experimental_backgroundImage: "linear-gradient(100deg, #54b0ff 0%, #1d7df5 45%, #0a55de 100%)", boxShadow: "0 8px 20px rgba(29, 101, 229, 0.18)" }),
      })}>
      {icon && <Icon name={icon} size={22} color={disabled ? colors.text2 : colors.white} />}
      <T size="strong" color={disabled ? colors.text2 : colors.white} style={{ fontSize: 18 }}>{text}</T>
      {arrow && !disabled && <Image source={require("../../assets/icon-arrow.png")} style={{ width: 20, height: 20 }} accessible={false} />}
    </Pressable>
  );
}

export const Dots = () => (
  <View accessible={false} style={{ flexDirection: "row", justifyContent: "center", gap: 10, paddingVertical: 4 }}>
    {[colors.primary, "#cbe0fa", "#cbe0fa"].map((color, i) => <View key={i} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />)}
  </View>
);

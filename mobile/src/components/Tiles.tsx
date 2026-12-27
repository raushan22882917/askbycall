import { Fragment } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { box } from "./Flow";
import { Icon, type IconName } from "./Icon";
import { Press } from "./Motion";
import { colors, T } from "./ui";

/** The full words of a page, one tap away. It stands next to the title. */
export const About = ({ title, text }: { title: string; text: string }) => (
  <Press deep={0.92} accessibilityRole="button" accessibilityLabel={`About ${title}`} onPress={() => Alert.alert(title, text, undefined, { cancelable: true })} style={look.about}><Icon name="info" size={22} /></Press>
);

/** Says something with pictures and two or three words each. `steps` puts an arrow between them. */
export const Pictures = ({ items, steps }: { items: readonly (readonly [IconName, string])[]; steps?: boolean }) => (
  <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
    {items.map(([icon, text], i) => (
      <Fragment key={text}>
        {steps && i > 0 && <View style={{ height: 52, justifyContent: "center" }}><Icon name="arrow" size={16} color={colors.muted} /></View>}
        <View accessible accessibilityLabel={text} style={{ flex: 1, alignItems: "center", gap: 6, paddingHorizontal: 2 }}>
          <View style={look.circle}><Icon name={icon} /></View>
          <T size="small" maxFontSizeMultiplier={1.3} style={{ textAlign: "center" }}>{text}</T>
        </View>
      </Fragment>
    ))}
  </View>
);

/** Choices as tiles with an icon. `hint` is read aloud by a screen reader only. */
export function Picks<V extends string>({ label, value, options, onChange, across = 2 }: { label: string; value?: V; options: readonly (readonly [key: V, icon: IconName, title: string, hint?: string])[]; onChange: (value: V) => void; across?: 2 | 3 }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
      {options.map(([key, icon, title, hint]) => {
        const on = key === value;
        return (
          <Press key={key} accessibilityRole="radio" accessibilityLabel={hint ? `${title}. ${hint}` : title} accessibilityState={{ checked: on }} onPress={() => onChange(key)} style={[box.card, look.pick, { flexBasis: across === 3 ? "30%" : "46%" }, on && look.on]}>
            <View style={[look.circle, on && { backgroundColor: colors.primary }]}><Icon name={icon} color={on ? colors.white : colors.primary} /></View>
            <T size="strong" maxFontSizeMultiplier={1.3} style={{ textAlign: "center", fontSize: 15, lineHeight: 20 }}>{title}</T>
          </Press>
        );
      })}
    </View>
  );
}

const look = StyleSheet.create({
  about: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: colors.card, boxShadow: "0 2px 12px rgba(41, 68, 136, 0.06)" },
  circle: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: "#dceafe" },
  pick: { flexGrow: 1, minHeight: 116, alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 8, paddingVertical: 12, borderRadius: 20, borderWidth: 1.5, borderColor: "transparent" },
  on: { borderColor: colors.primary, backgroundColor: "#e3eefe" },
});

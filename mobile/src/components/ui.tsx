import { createContext, useContext, type ReactNode, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type TextProps, type ViewStyle } from "react-native";
import { TextInput as SwipeInput } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Press } from "./Motion";
import Svg from "./Phone";

// The owner's colours, the same as on the website.
export const colors = {
  bg: "#f2f6fe", bg2: "#e6eefe", card: "#f8f9fd", primary: "#1d65e5", input: "#fbfcfe", border: "#c5d7f3", text: "#14213d", text2: "#294488",
  muted: "#5c6b87", success: "#20a66b", warning: "#f2a640", error: "#f04452", errorText: "#b3364a", white: "#ffffff",
};

const sizes = StyleSheet.create({
  title: { fontFamily: "Anek-SemiBold", fontSize: 30, lineHeight: 38 },
  heading: { fontFamily: "Anek-SemiBold", fontSize: 22, lineHeight: 29 },
  strong: { fontFamily: "Anek-SemiBold", fontSize: 17, lineHeight: 25 },
  body: { fontFamily: "Anek", fontSize: 17, lineHeight: 25 },
  small: { fontFamily: "Anek", fontSize: 15, lineHeight: 21 },
});

export function T({ size = "body", color = colors.text, style, ...rest }: TextProps & { size?: keyof typeof sizes; color?: string }) {
  const heading = size === "title" || size === "heading";
  return <Text accessibilityRole={heading ? "header" : undefined} maxFontSizeMultiplier={1.6} {...rest} style={[sizes[size], { color }, style]} />;
}

/** Room for the bottom bar on the pages that have it. */
export const BAR = 96;

export function Page({ children, refresh, bar }: { children: ReactNode; refresh?: React.ComponentProps<typeof ScrollView>["refreshControl"]; bar?: boolean }) {
  const edge = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, paddingTop: edge.top, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" refreshControl={refresh} contentContainerStyle={{ paddingTop: 4, paddingBottom: edge.bottom + (bar ? BAR + 16 : 32), paddingHorizontal: 20 }}>
        <View style={{ width: "100%", maxWidth: 640, alignSelf: "center", gap: 20 }}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Logo() {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48 }}>
      <Svg size={24} color={colors.primary} />
      <T size="heading">AskByCall</T>
    </View>
  );
}

type ButtonProps = { text: string; onPress: () => void; disabled?: boolean; label?: string; style?: ViewStyle };

export function Button({ text, onPress, disabled, label, style, color = colors.primary, on = colors.white }: ButtonProps & { color?: string; on?: string }) {
  return (
    <Press accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[look.button, { backgroundColor: disabled ? colors.border : color }, style]}>
      <T size="strong" color={disabled ? colors.text2 : on}>{text}</T>
    </Press>
  );
}

export function Quiet({ text, onPress, disabled, label, style, color = colors.primary }: ButtonProps & { color?: string }) {
  return (
    <Press accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[look.quiet, style]}>
      <T size="strong" color={color} style={disabled && { opacity: 0.5 }}>{text}</T>
    </Press>
  );
}

/** Says if something must be filled in. In words, because a star or a colour alone is easy to miss. */
export const Must = ({ yes }: { yes: boolean }) => (
  <View style={{ alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 2, borderRadius: 12, backgroundColor: yes ? "#fde3e6" : "#dceafe" }}><T size="small" maxFontSizeMultiplier={1.2} color={yes ? "#9c2437" : colors.text2}>{yes ? "Required" : "Optional"}</T></View>
);

/** True on pages that are turned with a swipe. A plain text box keeps the touch for itself, so a swipe that starts on it was lost. */
export const Swiped = createContext(false);

export function Field({ label, plain, must, hint, error, style, children, before, box, value, onChangeText, ...input }: TextInputProps & { label: string; /** The title above says it already, so the label is only read aloud. */ plain?: boolean; /** Marks the box as required. */ must?: boolean; hint?: string; error?: string; children?: ReactNode; before?: ReactNode; box?: ViewStyle }) {
  // Text the person typed is never written back into the box: that drops letters when they arrive fast.
  const [typed, setTyped] = useState<string>();
  const Input = useContext(Swiped) ? SwipeInput : TextInput;
  // Autocorrect is off because it turns Hindi written in English letters into other words.
  return (
    <View style={{ gap: 6 }}>
      {plain ? null : must ? <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}><T size="strong">{label}</T><Must yes /></View> : <T size="strong">{label}</T>}
      <View style={[look.field, { borderColor: error ? colors.error : colors.border, backgroundColor: input.editable === false ? colors.bg2 : colors.input }, box, !!error && { borderColor: colors.error }]}>
        {before}
        <Input accessibilityLabel={must ? `${label}, required` : label} accessibilityHint={error ?? hint} placeholderTextColor={colors.muted} maxFontSizeMultiplier={1.6} autoCorrect={false} spellCheck={false} {...input}
          value={value === typed ? undefined : value} onChangeText={(text) => { setTyped(text); onChangeText?.(text); }}
          style={[look.input, input.multiline && { minHeight: 76, textAlignVertical: "top" }, style]} />
        {children}
      </View>
      {(error || hint) && <T size="small" color={error ? colors.errorText : colors.text2}>{error || hint}</T>}
    </View>
  );
}

export function Notice({ text }: { text?: string | null | false }) {
  return text ? <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={look.notice}><T>{text}</T></View> : null;
}

export const Rule = ({ color = colors.border }) => <View style={{ height: 1, backgroundColor: color }} />;
export const Waiting = () => <ActivityIndicator color={colors.primary} size="large" style={{ alignSelf: "flex-start" }} />;
export const Dot = ({ color, size = 8 }: { color: string; size?: number }) => <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;

const look = StyleSheet.create({
  button: { minHeight: 52, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  quiet: { minHeight: 48, paddingHorizontal: 8, alignItems: "center", justifyContent: "center" },
  field: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 16 },
  input: { flex: 1, minHeight: 52, paddingHorizontal: 16, paddingVertical: 12, fontFamily: "Anek", fontSize: 17, color: colors.text },
  notice: { padding: 16, borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.bg2 },
});

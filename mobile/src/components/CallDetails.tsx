import DateTimePicker from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Keyboard, Platform, Pressable, View } from "react-native";
import { LANGUAGES, type Language } from "@/lib/assistant";
import { Choice, LanguageChoice } from "./Assistant";
import { Part } from "./Flow";
import { Icon, type IconName } from "./Icon";
import { Button, colors, Field, Notice, T } from "./ui";

export const TASK_STEPS = ["Task Details", "Call Script", "Review"] as const;
export const SOON = "As soon as possible";
export type Details = { contact: string; phone: string; language: Language | null; when: string };

export const nextHour = () => new Date(new Date().setMinutes(60, 0, 0));
export const inWords = (time: Date) => `${time.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}, ${time.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }).toUpperCase()}`;

const CODE = "+91 ";
/** Other countries are written with their own +. */
const withoutCode = (phone: string) => (phone.startsWith(CODE) ? phone.slice(CODE.length) : phone);

/** Who is called, in which language, and when. */
export function CallDetails({ value, onChange, errors, open: first = null }: { value: Details; onChange: (part: Partial<Details>) => void; errors: Record<string, string>; open?: "language" | "when" | null }) {
  const [open, setOpen] = useState(first);
  const [time, setTime] = useState(nextHour);
  const [today] = useState(() => new Date());
  const [picking, setPicking] = useState<"date" | "time" | null>(null);
  const [past, setPast] = useState(false);
  const abroad = value.phone.startsWith("+") && !value.phone.startsWith("+91");
  const pick = (which: "language" | "when") => { Keyboard.dismiss(); setPicking(null); setOpen(open === which ? null : which); };
  return (
    <>
      <Part icon="person" title="Contact Details">
        <Field label="Clinic or person" hint="Leave empty if it is in your task" value={value.contact} onChangeText={(contact) => onChange({ contact })} maxLength={80} error={errors.contact} />
        <Field label="Phone number" hint="Not needed for a test. No real phone rings yet" error={errors.phone} value={withoutCode(value.phone)} keyboardType="phone-pad" maxLength={16}
          onChangeText={(typed) => onChange({ phone: !typed.trim() ? "" : typed.startsWith("+") ? typed : CODE + typed })} before={abroad ? undefined : <T color={colors.text2} style={{ paddingLeft: 16 }}>+91</T>} />
      </Part>
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Menu icon="translate" label="Language" value={LANGUAGES.find(([key]) => key === value.language)?.[1] ?? "AI chooses"} open={open === "language"} onPress={() => pick("language")} />
          <Menu icon="clock" label="Call time" value={value.when || SOON} open={open === "when"} onPress={() => pick("when")} />
        </View>
        {open === "language" && <LanguageChoice label="The AI speaks first in" value={value.language ?? ("" as Language)} onChange={(language) => { onChange({ language }); setOpen(null); }} />}
        {open === "when" && (
          <>
            <Choice label="When should it call?" value={value.when ? "time" : "soon"} options={[["soon", SOON], ["time", "At a set time"]]} onChange={(choice) => { onChange({ when: choice === "soon" ? "" : inWords(time) }); setPicking(null); }} />
            {!!value.when && (
              <View style={{ flexDirection: "row", gap: 12 }}>
                <Button text="Change day" color={colors.bg2} on={colors.primary} onPress={() => setPicking("date")} style={{ flex: 1 }} />
                <Button text="Change time" color={colors.bg2} on={colors.primary} onPress={() => setPicking("time")} style={{ flex: 1 }} />
              </View>
            )}
            {picking && (
              <DateTimePicker key={picking} value={time} mode={picking} display={Platform.OS === "ios" ? "spinner" : "default"} accentColor={colors.primary} themeVariant="light" minimumDate={picking === "date" ? today : undefined}
                onValueChange={(_, date) => { setPast(date.getTime() < Date.now()); if (date.getTime() >= Date.now()) { setTime(date); onChange({ when: inWords(date) }); } if (Platform.OS !== "ios") setPicking(null); }} onDismiss={() => setPicking(null)} />
            )}
            <Notice text={past && "This time has passed. Choose a later time."} />
            <T size="small" color={colors.text2}>The time is saved in the plan. AskByCall does not call by itself yet, so you start the call.</T>
          </>
        )}
      </View>
    </>
  );
}

const Menu = ({ icon, label, value, open, onPress }: { icon: IconName; label: string; value: string; open: boolean; onPress: () => void }) => (
  <View style={{ flex: 1, gap: 6 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Icon name={icon} size={20} /><T size="strong" maxFontSizeMultiplier={1.2}>{label}</T></View>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value}`} accessibilityState={{ expanded: open }} onPress={onPress}
      style={({ pressed }) => ({ flexGrow: 1, minHeight: 52, paddingLeft: 14, paddingRight: 10, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: open ? colors.primary : colors.border, backgroundColor: colors.input, flexDirection: "row", alignItems: "center", gap: 4, opacity: pressed ? 0.7 : 1 })}>
      <T maxFontSizeMultiplier={1.2} style={{ flex: 1, fontSize: 16, lineHeight: 21 }}>{value}</T>
      <View style={{ transform: [{ rotate: open ? "-90deg" : "90deg" }] }}><Icon name="chevron" size={18} color={colors.text2} /></View>
    </Pressable>
  </View>
);

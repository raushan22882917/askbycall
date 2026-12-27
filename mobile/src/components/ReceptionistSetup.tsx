import DateTimePicker from "@react-native-community/datetimepicker";
import { useEffect, useState } from "react";
import { BackHandler, Platform, Pressable, StyleSheet, View } from "react-native";
import { explain } from "@/lib/api";
import { LANGUAGES, saveAssistant, type Handling, type Overview } from "@/lib/assistant";
import { Choice, LanguageChoice } from "./Assistant";
import { box, Flow, Part, Toggle } from "./Flow";
import { Icon, type IconName } from "./Icon";
import { Forward } from "./Intro";
import { Press } from "./Motion";
import { Button, colors, Field, Notice, T } from "./ui";

type Settings = Overview["settings"];
export type Answers = Pick<Settings, "language" | "note"> & { handling: Handling };
const NORMAL: Handling = { when: "always", days: [1, 2, 3, 4, 5], from: "09:00", to: "18:00", style: "friendly", collect: ["name", "reason", "time", "number"], reminders: true };

const WHEN: [Handling["when"], IconName, string, string][] = [
  ["always", "calendar", "Always", "The AI answers every call"],
  ["unanswered", "ban", "When I don’t answer", "The AI takes the call after you miss it"],
  ["unavailable", "minus", "When I’m unavailable", "While you are busy or your phone is off"],
  ["schedule", "calendar", "Custom schedule", "On the days and times you choose"],
];
const STYLES = [["friendly", "Friendly"], ["formal", "Formal"], ["brief", "Brief"]] as const;
const COLLECT: [Handling["collect"][number], string][] = [["name", "Who is calling"], ["reason", "Why they call"], ["time", "Day, time or amount"], ["number", "Number to call back"]];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const asDate = (time: string) => new Date(2026, 0, 1, Number(time.slice(0, 2)), Number(time.slice(3)));
const asTime = (date: Date) => `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
const show = (time: string) => asDate(time).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }).toUpperCase();

/** What was chosen, in words. Also shown on the page after the setup. */
export function inWords({ language, note, handling }: Settings): [string, string][] {
  const { when, days, from, to, style, collect, reminders } = handling ?? NORMAL;
  return [
    ["Answers", when === "schedule" ? `${days.length === 7 ? "Every day" : days.map((day) => DAYS[day].slice(0, 3)).join(", ")}, ${show(from)} to ${show(to)}` : WHEN.find(([key]) => key === when)![2]],
    ["Speaks", `${LANGUAGES.find(([key]) => key === language)?.[1] ?? "Hindi"} first, ${STYLES.find(([key]) => key === style)![1].toLowerCase()}`],
    ["Asks", collect.length ? COLLECT.filter(([key]) => collect.includes(key)).map(([, text]) => text).join(", ") : "Only for the message"],
    ["May tell callers", note.trim() || "Nothing private"],
    ["Reminders", reminders ? "Added after each call" : "Off"],
  ];
}

export const asAnswers = ({ language, note, handling }: Settings): Answers => ({ language, note, handling: handling ?? NORMAL });
/** What must be corrected before saving, or an empty text. */
export const wrongTimes = ({ handling: { when, days, from, to } }: Answers) => (when !== "schedule" ? "" : !days.length ? "Choose at least one day." : from === to ? "Choose two different times." : "");

/** How the AI answers callers. Used in the first setup and in the settings. */
export function AnswerChoices({ value, onChange }: { value: Answers; onChange: (value: Answers) => void }) {
  const { language, note, handling } = value;
  const [picking, setPicking] = useState<"from" | "to" | null>(null);
  const set = (part: Partial<Handling>) => onChange({ ...value, handling: { ...handling, ...part } });
  const flip = <V,>(list: V[], one: V) => (list.includes(one) ? list.filter((item) => item !== one) : [...list, one]);
  return (
    <>
      <T size="heading">When should the AI answer?</T>
      <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
        {WHEN.map(([key, icon, title, text]) => {
          const on = handling.when === key;
          return (
            <Press key={key} accessibilityRole="radio" accessibilityLabel={`${title}. ${text}`} accessibilityState={{ checked: on }} onPress={() => { setPicking(null); set({ when: key }); }} style={[box.card, look.option, on && { borderColor: colors.primary }]}>
              <View style={box.badge}><Icon name={icon} /></View>
              <View style={{ flex: 1 }}><T size="strong">{title}</T><T size="small" color={colors.text2}>{text}</T></View>
              <View style={[look.radio, on && { borderColor: colors.primary }]}>{on && <View style={look.dot} />}</View>
            </Press>
          );
        })}
      </View>
      {handling.when === "schedule" && (
        <View style={[box.card, { gap: 14 }]}>
          <View style={{ flexDirection: "row", gap: 4 }}>
            {[1, 2, 3, 4, 5, 6, 0].map((day) => {
              const on = handling.days.includes(day);
              return (
                <Pressable key={day} accessibilityRole="checkbox" accessibilityLabel={DAYS[day]} accessibilityState={{ checked: on }} onPress={() => set({ days: flip(handling.days, day).sort() })} style={[look.day, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                  <T size="strong" maxFontSizeMultiplier={1.1} color={on ? colors.white : colors.text} style={{ fontSize: 14 }}>{DAYS[day].slice(0, 2)}</T>
                </Pressable>
              );
            })}
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {(["from", "to"] as const).map((end) => (
              <Button key={end} text={`${end === "from" ? "From" : "To"} ${show(handling[end])}`} onPress={() => setPicking(picking === end ? null : end)} color={colors.bg2} on={colors.text} style={{ flex: 1, paddingHorizontal: 8 }} />
            ))}
          </View>
          {picking && (
            <DateTimePicker key={picking} value={asDate(handling[picking])} mode="time" display={Platform.OS === "ios" ? "spinner" : "default"} accentColor={colors.primary} themeVariant="light"
              onValueChange={(_, date) => { set({ [picking]: asTime(date) }); if (Platform.OS !== "ios") setPicking(null); }} onDismiss={() => setPicking(null)} />
          )}
        </View>
      )}
      <T size="small" color={colors.text2}>Your phone decides which calls reach the AI.</T>
      <Part icon="chat" title="Conversation style">
        <Choice label="How it speaks" value={handling.style} options={STYLES} onChange={(style) => set({ style })} />
        <LanguageChoice label="First language" value={language} onChange={(to) => onChange({ ...value, language: to })} />
        <T size="small" color={colors.text2}>It changes to the caller’s language by itself.</T>
      </Part>
      <Part icon="note" title="What it asks">
        <View>
          {COLLECT.map(([key, text]) => <Toggle key={key} text={text} on={handling.collect.includes(key)} onChange={() => set({ collect: flip(handling.collect, key) })} />)}
        </View>
        <Field label="What it may tell callers" hint="Leave this empty to keep everything private" placeholder="I am free after 6 PM" value={note} onChangeText={(to) => onChange({ ...value, note: to })} maxLength={400} multiline />
      </Part>
      <Part icon="bolt" title="After the call">
        <Toggle text="Add reminders for things to do" on={handling.reminders} onChange={(reminders) => set({ reminders })} />
        <T size="small" color={colors.text2}>The summary is always written. The AI never pays, books or promises anything for you.</T>
      </Part>
    </>
  );
}

/** Only for changes. The first choice is made in the setup after signing up. */
export function ReceptionistSettings({ settings, onDone, onLeave }: { settings: Settings; onDone: (saved: Answers) => void; onLeave: () => void }) {
  const [value, setValue] = useState(() => asAnswers(settings));
  const [trouble, setTrouble] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => { onLeave(); return true; });
    return () => back.remove();
  }, [onLeave]);

  async function save() {
    const wrong = wrongTimes(value);
    if (wrong) return setTrouble(wrong);
    setBusy(true);
    setTrouble("");
    try {
      await saveAssistant(value.language, value.note, value.handling);
      onDone(value);
    } catch (error) {
      setTrouble(explain(error).message);
      setBusy(false);
    }
  }
  return (
    <Flow title="AI Receptionist" onBack={onLeave} foot={<><Notice text={trouble} /><Forward text={busy ? "Saving" : "Save"} onPress={() => void save()} disabled={busy} arrow={false} /></>}>
      <AnswerChoices value={value} onChange={(next) => { setTrouble(""); setValue(next); }} />
    </Flow>
  );
}

export const Chosen = ({ settings }: { settings: Settings }) => (
  <View style={{ gap: 12 }}>
    {inWords(settings).map(([name, value]) => <View key={name} accessible><T size="small" color={colors.text2}>{name}</T><T>{value}</T></View>)}
  </View>
);

const look = StyleSheet.create({
  option: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderWidth: 1.5, borderColor: "transparent" },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary },
  day: { flex: 1, minHeight: 48, borderRadius: 16, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", backgroundColor: colors.input },
});

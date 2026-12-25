import DateTimePicker from "@react-native-community/datetimepicker";
import { useEffect, useRef, useState } from "react";
import { BackHandler, Image, Platform, Pressable, StyleSheet, View, type ScrollViewInstance } from "react-native";
import { explain } from "@/lib/api";
import { LANGUAGES, saveAssistant, type Handling, type Overview } from "@/lib/assistant";
import { Choice, LanguageChoice } from "./Assistant";
import { box, Flow, Part, Steps, Toggle } from "./Flow";
import { Icon, type IconName } from "./Icon";
import { Forward } from "./Intro";
import { Button, colors, Field, Notice, T } from "./ui";

type Settings = Overview["settings"];
const NORMAL: Handling = { when: "always", days: [1, 2, 3, 4, 5], from: "09:00", to: "18:00", style: "friendly", collect: ["name", "reason", "time", "number"], reminders: true };

const STEPS = ["Availability", "Call Handling", "Confirmation"];
const BENEFITS: [IconName, string][] = [["call", "Answers\nfor you"], ["note", "Writes down\nthe details"], ["bell", "Reminds you\nwhat to do"]];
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

export function ReceptionistSetup({ settings, onDone, onLeave }: { settings: Settings; onDone: (saved: Settings) => void; onLeave: () => void }) {
  const page = useRef<ScrollViewInstance>(null);
  const [step, setStep] = useState(0);
  const [language, setLanguage] = useState(settings.language);
  const [note, setNote] = useState(settings.note);
  const [handling, setHandling] = useState<Handling>(settings.handling ?? NORMAL);
  const [picking, setPicking] = useState<"from" | "to" | null>(null);
  const [trouble, setTrouble] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (part: Partial<Handling>) => { setTrouble(""); setHandling((now) => ({ ...now, ...part })); };
  const flip = <V,>(list: V[], one: V) => (list.includes(one) ? list.filter((item) => item !== one) : [...list, one]);

  function go(to: number) {
    setTrouble("");
    setPicking(null);
    if (to < 0) return onLeave();
    setStep(to);
    page.current?.scrollTo({ y: 0, animated: false });
  }
  // The Android back button goes one step back, not out of the setup.
  useEffect(() => {
    if (!step) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => { setPicking(null); setStep(step - 1); return true; });
    return () => back.remove();
  }, [step]);

  async function next() {
    if (step === 0 && handling.when === "schedule" && (!handling.days.length || handling.from === handling.to)) return setTrouble(handling.days.length ? "Choose two different times." : "Choose at least one day.");
    if (step < 2) return go(step + 1);
    setBusy(true);
    setTrouble("");
    try {
      await saveAssistant(language, note, handling);
      onDone({ language, note, handling });
    } catch (error) {
      setTrouble(explain(error).message);
      setBusy(false);
    }
  }

  return (
    <Flow page={page} title={step === 0 ? "" : "AI Receptionist"} onBack={() => go(step - 1)} foot={<Forward text={busy ? "Saving" : step === 2 ? "Save" : "Continue"} onPress={next} disabled={busy} arrow={step < 2} />}>
      {step === 0 && (
        <>
          <View style={look.hero}>
            <Image source={require("../../assets/setup-back.png")} style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]} resizeMode="stretch" accessible={false} />
            <Image source={require("../../assets/robot-in.png")} style={{ width: 200, height: 140 }} accessible={false} />
          </View>
          <View style={{ gap: 4 }}>
            <T size="title" style={look.middle}>AI Receptionist</T>
            <T color={colors.text2} style={look.middle}>It says it is your AI assistant, asks who is calling and why, and writes it down for you.</T>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {BENEFITS.map(([icon, text]) => (
              <View key={text} accessible accessibilityLabel={text.replace("\n", " ")} style={{ flex: 1, alignItems: "center", gap: 6 }}>
                <View style={box.badge}><Icon name={icon} /></View>
                <T size="small" maxFontSizeMultiplier={1.2} style={{ textAlign: "center", fontSize: 14, lineHeight: 18 }}>{text}</T>
              </View>
            ))}
          </View>
        </>
      )}

      <Steps names={STEPS} at={step} />

      {step === 0 && (
        <>
          <T size="heading">When should the AI answer?</T>
          <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
            {WHEN.map(([key, icon, title, text]) => {
              const on = handling.when === key;
              return (
                <Pressable key={key} accessibilityRole="radio" accessibilityLabel={`${title}. ${text}`} accessibilityState={{ checked: on }} onPress={() => { setPicking(null); set({ when: key }); }} style={({ pressed }) => [box.card, look.option, on && { borderColor: colors.primary }, pressed && { opacity: 0.8 }]}>
                  <View style={box.badge}><Icon name={icon} /></View>
                  <View style={{ flex: 1 }}><T size="strong">{title}</T><T size="small" color={colors.text2}>{text}</T></View>
                  <View style={[look.radio, on && { borderColor: colors.primary }]}>{on && <View style={look.dot} />}</View>
                </Pressable>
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
          <T size="small" color={colors.text2}>Your phone decides which calls reach the AI. After this setup, open Your number to connect one, or start a test call at any time.</T>
        </>
      )}

      {step === 1 && (
        <>
          <Part icon="chat" title="Conversation style">
            <Choice label="How it speaks" value={handling.style} options={STYLES} onChange={(style) => set({ style })} />
            <LanguageChoice label="First language" value={language} onChange={setLanguage} />
            <T size="small" color={colors.text2}>It changes to the caller’s language by itself.</T>
          </Part>
          <Part icon="note" title="What it asks">
            <View>
              {COLLECT.map(([key, text]) => <Toggle key={key} text={text} on={handling.collect.includes(key)} onChange={() => set({ collect: flip(handling.collect, key) })} />)}
            </View>
            <Field label="What it may tell callers" hint="Leave this empty to keep everything private" placeholder="I am free after 6 PM" value={note} onChangeText={setNote} maxLength={400} multiline />
          </Part>
          <Part icon="bolt" title="After the call">
            <Toggle text="Add reminders for things to do" on={handling.reminders} onChange={(reminders) => set({ reminders })} />
            <T size="small" color={colors.text2}>The summary is always written. The AI never pays, books or promises anything for you.</T>
          </Part>
        </>
      )}

      {step === 2 && (
        <>
          <T size="heading">Is this right?</T>
          <View style={box.card}><Chosen settings={{ language, note, handling }} /></View>
          <T color={colors.text2}>The AI always says that it is an AI. Only the words of a call are saved, not the sound, and you can delete them.</T>
        </>
      )}
      <Notice text={trouble} />
    </Flow>
  );
}

export const Chosen = ({ settings }: { settings: Settings }) => (
  <View style={{ gap: 12 }}>
    {inWords(settings).map(([name, value]) => <View key={name} accessible><T size="small" color={colors.text2}>{name}</T><T>{value}</T></View>)}
  </View>
);

const look = StyleSheet.create({
  hero: { height: 160, marginHorizontal: -16, marginTop: -12, alignItems: "center", justifyContent: "center" },
  middle: { textAlign: "center" },
  option: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderWidth: 1.5, borderColor: "transparent" },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary },
  day: { flex: 1, minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", backgroundColor: colors.input },
});

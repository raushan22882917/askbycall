import DateTimePicker from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Keyboard, Platform, StyleSheet, View } from "react-native";
import SimCalls from "../../modules/simcalls";
import { LANGUAGES, type Language } from "@/lib/assistant";
import { LONGEST_LINE, MOST_LINES } from "@/lib/tasks";
import { Choice } from "./Assistant";
import { box, Part } from "./Flow";
import { Icon } from "./Icon";
import { Press } from "./Motion";
import { Picks } from "./Tiles";
import { Button, colors, Field, Notice, Quiet, T } from "./ui";

export const TASK_STEPS = ["Task", "Script", "Review"] as const;
export const SOON = "As soon as possible";
export type Details = { contact: string; phone: string; language: Language | null; when: string };

const nextHour = () => new Date(new Date().setMinutes(60, 0, 0));
const tomorrow = (hour: number) => { const day = new Date(); day.setDate(day.getDate() + 1); day.setHours(hour, 0, 0, 0); return day; };
/** The next full hour, or tomorrow afternoon when that is too late or too early to ring anyone. */
export const soonest = () => { const next = nextHour(); return next.getHours() >= 9 && next.getHours() < 21 ? next : tomorrow(17); };
export const inWords = (time: Date) => `${time.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}, ${time.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }).toUpperCase()}`.replace(/\s/g, " "); // The server keeps plain spaces.

const CODE = "+91 ";
/** Other countries are written with their own +. */
const withoutCode = (phone: string) => (phone.startsWith(CODE) ? phone.slice(CODE.length) : phone);

type Editing = { value: Details; onChange: (part: Partial<Details>) => void };

/** Who is called: someone from the phone's contacts, or a name and number that are typed. */
export function Who({ value, onChange, errors }: Editing & { errors: Record<string, string> }) {
  const [asked, setTyping] = useState(!SimCalls);
  const [note, setNote] = useState("");
  const typing = asked || !!errors.contact || !!errors.phone;
  const abroad = value.phone.startsWith("+") && !value.phone.startsWith("+91");
  async function choose() {
    Keyboard.dismiss();
    setNote("");
    try {
      const person = await SimCalls?.pickContact();
      if (!person) return;
      onChange({ contact: person.name.trim().slice(0, 80), phone: person.phone.replace(/[^\d+\s()-]/g, "").trim().slice(0, 20) });
      setTyping(false);
    } catch {
      setNote("Your contacts could not be opened. Type the name and number.");
      setTyping(true);
    }
  }
  const chosen = value.contact || value.phone;
  return (
    <Part icon="person" title="Who to call">
      {typing ? (
        <>
          <Field label="Name" placeholder="City Clinic" value={value.contact} onChangeText={(contact) => onChange({ contact })} maxLength={80} error={errors.contact} />
          <Field label="Phone number" error={errors.phone} value={withoutCode(value.phone)} keyboardType="phone-pad" maxLength={16}
            onChangeText={(typed) => onChange({ phone: !typed.trim() ? "" : typed.startsWith("+") ? typed : CODE + typed })} before={abroad ? undefined : <T color={colors.text2} style={{ paddingLeft: 16 }}>+91</T>} />
        </>
      ) : chosen ? (
        <View style={look.person}>
          <View style={look.face}><T size="heading" maxFontSizeMultiplier={1.1} color={colors.white}>{(value.contact || "#").trim().charAt(0).toUpperCase()}</T></View>
          <View accessible style={{ flex: 1 }}><T size="strong" numberOfLines={1}>{value.contact || "No name"}</T>{!!value.phone && <T size="small" color={colors.text2}>{value.phone}</T>}</View>
          <Press accessibilityRole="button" accessibilityLabel="Change the name or number" onPress={() => setTyping(true)} style={look.small}><Icon name="edit" size={20} /></Press>
        </View>
      ) : null}
      {!!SimCalls && (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button text={chosen ? "Other contact" : "Contacts"} label="Choose from contacts" color={chosen ? colors.bg2 : colors.primary} on={chosen ? colors.primary : colors.white} onPress={() => void choose()} style={{ flex: 1 }} />
          {!typing && !chosen && <Button text="Type number" color={colors.bg2} on={colors.primary} onPress={() => setTyping(true)} style={{ flex: 1 }} />}
        </View>
      )}
      <Notice text={note} />
    </Part>
  );
}

/** The questions the AI asks, one row each. */
export function QuestionList({ value, onChange, error, draft, onDraft }: { value: string[]; onChange: (value: string[]) => void; error?: string; /** What is typed but not added yet. The page keeps it, so it is not lost. */ draft: string; onDraft: (text: string) => void }) {
  const add = () => {
    const one = draft.replace(/\s+/g, " ").trim();
    if (!one) return;
    if (!value.includes(one)) onChange([...value, one]);
    onDraft("");
  };
  return (
    <View style={{ gap: 10 }}>
      {value.map((question, i) => (
        <View key={question} style={look.question}>
          <View style={look.number}><T size="strong" maxFontSizeMultiplier={1.1} color={colors.primary}>{i + 1}</T></View>
          <T style={{ flex: 1, paddingVertical: 10 }}>{question}</T>
          <Press accessibilityRole="button" accessibilityLabel={`Remove question ${i + 1}: ${question}`} onPress={() => onChange(value.filter((_, at) => at !== i))} style={look.small}><Icon name="minus" size={20} color={colors.errorText} /></Press>
        </View>
      ))}
      {value.length < MOST_LINES ? (
        <Field label={value.length ? "Next question" : "Questions"} placeholder="What is the fee?" error={error} value={draft} onChangeText={onDraft} maxLength={LONGEST_LINE} returnKeyType="done" submitBehavior="submit" onSubmitEditing={add}>
          <Press accessibilityRole="button" accessibilityLabel="Add question" disabled={!draft.trim()} onPress={add} style={[look.small, { margin: 4, backgroundColor: draft.trim() ? colors.primary : colors.bg2 }]}><Icon name="add" size={20} color={draft.trim() ? colors.white : colors.muted} /></Press>
        </Field>
      ) : <T size="small" color={colors.text2}>{`${MOST_LINES} questions at most`}</T>}
    </View>
  );
}

/** When the call should be made. */
export function When({ value, onChange }: Editing) {
  const [hour] = useState(soonest);
  const [morning] = useState(() => tomorrow(10));
  const [time, setTime] = useState(soonest);
  const [today] = useState(() => new Date());
  const [picking, setPicking] = useState<"date" | "time" | null>(null);
  const [past, setPast] = useState(false);
  const [own, setOwn] = useState(false);
  const now = !value.when ? "soon" : own ? "own" : value.when === inWords(hour) ? "hour" : value.when === inWords(morning) ? "morning" : "own";
  const keep = (date: Date) => { const late = date.getTime() < Date.now(); setPast(late); if (!late) onChange({ when: inWords(date) }); };
  function choose(to: "soon" | "hour" | "morning" | "own") {
    Keyboard.dismiss();
    setPast(false);
    setOwn(to === "own");
    if (to === "own") return setPicking("date");
    setPicking(null);
    onChange({ when: to === "soon" ? "" : inWords(to === "hour" ? hour : morning) });
  }
  return (
    <View style={{ gap: 12 }}>
      <T size="heading">When</T>
      <Picks label="When to call" value={now} onChange={choose} options={[["soon", "bolt", "Now"], ["hour", "clock", `${hour.getDate() === today.getDate() ? "Today" : "Tomorrow"} ${clock(hour)}`, inWords(hour)], ["morning", "calendar", "Tomorrow 10 AM", inWords(morning)], ["own", "edit", now === "own" ? value.when : "Choose time", "Opens the calendar"]]} />
      {picking && (
        <DateTimePicker key={picking} value={time} mode={picking} display={Platform.OS === "ios" ? "spinner" : "default"} accentColor={colors.primary} themeVariant="light" minimumDate={picking === "date" ? today : undefined}
          onValueChange={(_, date) => { setTime(date); if (Platform.OS === "ios" || picking === "time") keep(date); if (Platform.OS !== "ios") setPicking(picking === "date" ? "time" : null); }} onDismiss={() => { if (picking === "time") keep(time); setPicking(null); }} />
      )}
      {picking === "date" && Platform.OS === "ios" && <Quiet text="Choose the time" onPress={() => setPicking("time")} />}
      <Notice text={past && "This time has passed. Choose a later time."} />
    </View>
  );
}
const clock = (time: Date) => time.toLocaleTimeString("en-IN", { hour: "numeric" }).toUpperCase();

/** The language the AI speaks first. Closed until it is needed. */
export function Speaks({ value, onChange, open: first = false }: Editing & { open?: boolean }) {
  const [open, setOpen] = useState(first);
  const name = LANGUAGES.find(([key]) => key === value.language)?.[1] ?? "AI chooses";
  return (
    <View style={[box.card, { paddingVertical: 6, gap: 10 }]}>
      <Press accessibilityRole="button" accessibilityLabel={`Language, ${name}`} accessibilityState={{ expanded: open }} onPress={() => { Keyboard.dismiss(); setOpen(!open); }} style={look.row}>
        <Icon name="translate" /><T size="strong" style={{ flex: 1 }}>Language</T><T color={colors.text2}>{name}</T>
        <View style={{ transform: [{ rotate: open ? "-90deg" : "90deg" }] }}><Icon name="chevron" size={18} color={colors.text2} /></View>
      </Press>
      {open && <View style={{ paddingBottom: 10 }}><Choice fit label="The AI speaks first in" value={value.language ?? ("" as Language)} options={LANGUAGES} onChange={(language) => { onChange({ language }); setOpen(false); }} /></View>}
    </View>
  );
}

const look = StyleSheet.create({
  person: { flexDirection: "row", alignItems: "center", gap: 12 },
  face: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary },
  small: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  question: { flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: 10, borderRadius: 16, backgroundColor: colors.bg2 },
  number: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: colors.white },
  row: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 10 },
});

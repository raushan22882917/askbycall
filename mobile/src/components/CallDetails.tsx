import DateTimePicker from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Keyboard, Platform, StyleSheet, View } from "react-native";
import SimCalls from "../../modules/simcalls";
import { LANGUAGES, type Language } from "@/lib/assistant";
import { LONGEST_LINE, MOST_LINES } from "@/lib/tasks";
import { Choice } from "./Assistant";
import { box, Part } from "./Flow";
import { Icon, type IconName } from "./Icon";
import { Press } from "./Motion";
import { colors, Field, Notice, Quiet, T } from "./ui";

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
    <Part icon="person" title="Who to call" side={!!SimCalls && <Quiet text={typing ? "Contacts" : chosen ? "Edit" : "Type number"} label={typing ? "Choose from contacts" : chosen ? "Edit the name or number" : "Type a number"} onPress={() => (typing ? void choose() : setTyping(true))} style={look.side} />}>
      {typing ? (
        <>
          <Field label="Name" placeholder="City Clinic" value={value.contact} onChangeText={(contact) => onChange({ contact })} maxLength={80} error={errors.contact} />
          <Field label="Phone number" error={errors.phone} value={withoutCode(value.phone)} keyboardType="phone-pad" maxLength={16}
            onChangeText={(typed) => onChange({ phone: !typed.trim() ? "" : typed.startsWith("+") ? typed : CODE + typed })} before={abroad ? undefined : <T color={colors.text2} style={{ paddingLeft: 16 }}>+91</T>} />
        </>
      ) : (
        <Press accessibilityRole="button" accessibilityLabel={chosen ? `${value.contact || "No name"}, ${value.phone}. Choose someone else` : "Choose from contacts"} onPress={() => void choose()} style={look.person}>
          <View style={look.face}>{!chosen ? <Icon name="people" size={26} /> : PLACE.test(value.contact) || !value.contact ? <Icon name={value.contact ? "building" : "call"} size={26} /> : <T size="heading" maxFontSizeMultiplier={1.1} color={colors.primary}>{value.contact.trim().charAt(0).toUpperCase()}</T>}</View>
          <View style={{ flex: 1 }}><T size="strong" numberOfLines={1}>{chosen ? value.contact || "No name" : "Choose a contact"}</T><T size="small" numberOfLines={1} color={colors.text2}>{chosen ? value.phone || "No number" : "From your phone"}</T></View>
          <Icon name="chevron" size={18} color={colors.text} />
        </Press>
      )}
      <Notice text={note} />
    </Part>
  );
}
// A place gets a building, a person gets the first letter.
const PLACE = /clinic|hospital|doctor|dental|dentist|shop|store|bank|hotel|restaurant|school|college|office|salon|centre|center|service/i;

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
  const times = [["hour", `${hour.getDate() === today.getDate() ? "Today" : "Tomorrow"} ${clock(hour)}`], ["morning", "Tomorrow 10 AM"], ["own", now === "own" ? value.when : "Choose time"]] as const;
  return (
    <Part icon="calendar" title="When to call">
      <View accessibilityRole="radiogroup" accessibilityLabel="When to call" style={{ flexDirection: "row", gap: 10 }}>
        <Pick icon="bolt" text="Now" on={now === "soon"} onPress={() => choose("soon")} />
        <Pick icon="calendar" text="Schedule" on={now !== "soon"} onPress={() => now === "soon" && choose("hour")} />
      </View>
      {now !== "soon" && (
        <View accessibilityRole="radiogroup" accessibilityLabel="Time" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {times.map(([key, text]) => (
            <Press key={key} accessibilityRole="radio" accessibilityState={{ checked: now === key }} accessibilityHint={key === "own" ? "Opens the calendar" : undefined} onPress={() => choose(key)} style={[look.time, now === key && { backgroundColor: colors.primary }]}>
              <T size="strong" maxFontSizeMultiplier={1.3} color={now === key ? colors.white : colors.primary} style={{ fontSize: 15, lineHeight: 20 }}>{text}</T>
            </Press>
          ))}
        </View>
      )}
      {picking && (
        <DateTimePicker key={picking} value={time} mode={picking} display={Platform.OS === "ios" ? "spinner" : "default"} accentColor={colors.primary} themeVariant="light" minimumDate={picking === "date" ? today : undefined}
          onValueChange={(_, date) => { setTime(date); if (Platform.OS === "ios" || picking === "time") keep(date); if (Platform.OS !== "ios") setPicking(picking === "date" ? "time" : null); }} onDismiss={() => { if (picking === "time") keep(time); setPicking(null); }} />
      )}
      {picking === "date" && Platform.OS === "ios" && <Quiet text="Choose the time" onPress={() => setPicking("time")} />}
      <Notice text={past && "This time has passed. Choose a later time."} />
    </Part>
  );
}
const Pick = ({ icon, text, on, onPress }: { icon: IconName; text: string; on: boolean; onPress: () => void }) => (
  <Press accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={onPress} style={[look.pick, on && look.on]}>
    <Icon name={icon} size={22} color={on ? colors.primary : colors.text} /><T size="strong" maxFontSizeMultiplier={1.3} style={{ fontSize: 16 }}>{text}</T>
  </Press>
);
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
  person: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 76, paddingVertical: 10, paddingLeft: 12, paddingRight: 16, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.input },
  side: { marginVertical: -10, paddingHorizontal: 0 },
  pick: { flex: 1, minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 8, borderRadius: 20, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.input },
  on: { borderColor: colors.primary, backgroundColor: "#e3eefe" },
  time: { minHeight: 48, paddingHorizontal: 16, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg2 },
  face: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: "#dceafe" },
  small: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  question: { flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: 10, borderRadius: 16, backgroundColor: colors.bg2 },
  number: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: colors.white },
  row: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 10 },
});

import DateTimePicker from "@react-native-community/datetimepicker";
import { useEffect, useState, type ReactNode } from "react";
import { BackHandler, Platform, Pressable, StyleSheet, View } from "react-native";
import { explain } from "@/lib/api";
import { LANGUAGES, saveAssistant, type Handling, type Language, type Overview } from "@/lib/assistant";
import { LONGEST_QUESTION, MOST_QUESTIONS, PEOPLE, SUGGESTED, type Person } from "@/lib/questions";
import { box, Flow, Option, Part, Toggle } from "./Flow";
import { Icon, type IconName } from "./Icon";
import { Forward } from "./Intro";
import { Press } from "./Motion";
import { About, Picks } from "./Tiles";
import { Button, colors, Field, Notice, Quiet, T } from "./ui";

type Settings = Overview["settings"];
export type Answers = Pick<Settings, "language" | "note"> & { handling: Handling };
const NORMAL: Handling = { when: "always", days: [1, 2, 3, 4, 5], from: "09:00", to: "18:00", style: "friendly", collect: ["name", "reason", "time", "number"], reminders: true };

const WHEN: [Handling["when"], IconName, string, string][] = [
  ["always", "call", "Always", "The AI answers every call"],
  ["unanswered", "missed", "When I don’t answer", "The AI takes the call after you miss it"],
  ["unavailable", "minus", "When I’m unavailable", "While you are busy or your phone is off"],
  ["schedule", "calendar", "Custom schedule", "On the days and times you choose"],
];
const STYLES = [["friendly", "Friendly"], ["formal", "Formal"], ["brief", "Brief"]] as const;
const STYLE_CARDS: Record<Handling["style"], [IconName, string]> = { friendly: ["person", "Warm, as with someone you know"], formal: ["work", "Polite, for work calls"], brief: ["bolt", "Short, only what is needed"] };
const COLLECT: [Handling["collect"][number], string][] = [["name", "Who is calling"], ["company", "Their company or place"], ["reason", "Why they call"], ["time", "Day, time or amount"], ["number", "Number to call back"]];
/** An example of what callers may be told, for each kind of person. */
const EXAMPLE: Record<Person, string> = { personal: "I am free after 6 PM", business: "I can start new work next week", student: "I am in class until 4 PM", shop: "We are open from 10 AM to 8 PM", other: "I am free after 6 PM" };
const KINDS: Record<Person, [IconName, string]> = {
  personal: ["person", "Handle my personal calls and messages"], business: ["work", "Customer and client enquiries"], student: ["student", "Calls about college, projects and exams"],
  shop: ["shop", "Order requests, timings and prices"], other: ["grid", "Choose every question myself"],
};
const SHARING: [NonNullable<Handling["sharing"]> | "each", IconName, string, string][] = [
  ["each", "globe", "Share what I approved", "Each note goes only to the people you chose for it"],
  ["trusted", "people", "Only with trusted contacts", "Other callers can only leave a message"],
  ["private", "lock", "Keep everything private", "The AI only takes messages"],
];
const SHARING_TILES = SHARING.map(([key, icon, title, text], i) => [key, icon, ["What I approved", "Trusted contacts", "Nothing"][i], `${title}. ${text}`] as const);
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const asDate = (time: string) => new Date(2026, 0, 1, Number(time.slice(0, 2)), Number(time.slice(3)));
const asTime = (date: Date) => `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
const show = (time: string) => asDate(time).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }).toUpperCase();

/** What was chosen, in words. Also shown on the page after the setup. */
export function inWords({ language, note, handling }: Pick<Settings, "language" | "note" | "handling">): [string, string][] {
  const { when, days, from, to, style, collect, reminders, sharing, questions = [] } = handling ?? NORMAL;
  return [
    ["Answers", when === "schedule" ? `${days.length === 7 ? "Every day" : days.map((day) => DAYS[day].slice(0, 3)).join(", ")}, ${show(from)} to ${show(to)}` : WHEN.find(([key]) => key === when)![2]],
    ["Speaks", `${LANGUAGES.find(([key]) => key === language)?.[1] ?? "Hindi"} first, ${STYLES.find(([key]) => key === style)![1].toLowerCase()}`],
    ["Asks", [...COLLECT.filter(([key]) => collect.includes(key)).map(([, text]) => text), ...questions].join(", ") || "Only for the message"],
    ["May tell callers", sharing === "private" ? "Nothing" : `${note.trim() || "Only what you approved"}${sharing === "trusted" ? ", to trusted contacts" : ""}`],
    ["Reminders", reminders ? "Added after each call" : "Off"],
  ];
}

export const asAnswers = ({ language, note, handling }: Settings): Answers => ({ language, note, handling: handling ?? NORMAL });
/** What must be corrected before saving, or an empty text. */
export const wrongTimes = ({ handling: { when, days, from, to } }: Answers) => (when !== "schedule" ? "" : !days.length ? "Choose at least one day." : from === to ? "Choose two different times." : "");

type Editing = { value: Answers; onChange: (value: Answers) => void };
const setter = ({ value, onChange }: Editing) => (part: Partial<Handling>) => onChange({ ...value, handling: { ...value.handling, ...part } });
const flip = <V,>(list: V[], one: V) => (list.includes(one) ? list.filter((item) => item !== one) : [...list, one]);

/** What the AI is used for. It chooses the first questions. */
export function KindChoice(props: Editing & { missing?: boolean; /** Tiles without the explanations. */ tiles?: boolean }) {
  const { person, questions = [] } = props.value.handling, set = setter(props);
  // The questions of the old kind go, and what the person wrote stays.
  const become = (to: Person) => {
    if (to === person) return;
    const own = questions.filter((one) => !Object.values(SUGGESTED).some((list) => list.includes(one)));
    set({ person: to, questions: [...SUGGESTED[to].slice(0, MOST_QUESTIONS - own.length), ...own] });
  };
  if (props.tiles) return <Picks across={3} label="What do you use it for?" value={person} options={PEOPLE.map(([key, name]) => [key, KINDS[key][0], name, KINDS[key][1]] as const)} onChange={become} />;
  return <View accessibilityRole="radiogroup" style={{ gap: 8 }}>{PEOPLE.map(([key, name]) => <Option key={key} icon={KINDS[key][0]} title={name} text={KINDS[key][1]} missing={props.missing} on={person === key} onPress={() => become(key)} />)}</View>;
}

/** `bare`: the page of the setup already asks the question above it. */
type Bare = { bare?: boolean };
export function WhenChoice({ bare, ...props }: Editing & Bare) {
  const { handling } = props.value, set = setter(props);
  const [picking, setPicking] = useState<"from" | "to" | null>(null);
  return (
    <View style={{ gap: 12 }}>
      {!bare && <T size="heading">When should the AI answer?</T>}
      {!bare ? <Picks label="When should the AI answer?" value={handling.when} options={WHEN} onChange={(when) => { setPicking(null); set({ when }); }} /> : <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
        {WHEN.map(([key, icon, title, text]) => <Option key={key} icon={icon} title={title} text={text} on={handling.when === key} onPress={() => { setPicking(null); set({ when: key }); }} />)}
      </View>}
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
    </View>
  );
}

const OWN_NAMES: Record<Language, string> = { hi: "हिन्दी", en: "English", bn: "বাংলা", gu: "ગુજરાતી", kn: "ಕನ್ನಡ", ml: "മലയാളം", mr: "मराठी", od: "ଓଡ଼ିଆ", pa: "ਪੰਜਾਬੀ", ta: "தமிழ்", te: "తెలుగు" };

/** The first thing asked about a person, because the AI asks all its questions in this language. */
export function MainLanguage({ value, onChange, bare }: Editing & Bare) {
  const list = (
    <View accessibilityRole="radiogroup" accessibilityLabel="Your main language" style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
      {LANGUAGES.map(([key, english]) => {
        const on = value.language === key;
        return (
          <Press key={key} accessibilityRole="radio" accessibilityLabel={english} accessibilityState={{ checked: on }} onPress={() => onChange({ ...value, language: key })} style={[look.language, on && look.chosen]}>
            <T size="strong" color={on ? colors.primary : colors.text}>{OWN_NAMES[key]}</T>
            {key !== "en" && <T size="small" color={colors.text2}>{english}</T>}
          </Press>
        );
      })}
    </View>
  );
  return bare ? list : <Part icon="translate" title="Your main language">{list}</Part>;
}

/** One card for each way of speaking. */
export const StyleCards = (props: Editing) => (
  <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
    {STYLES.map(([key, name]) => <Option key={key} icon={STYLE_CARDS[key][0]} title={name} text={STYLE_CARDS[key][1]} on={props.value.handling.style === key} onPress={() => setter(props)({ style: key })} />)}
  </View>
);

export const StyleChoice = (props: Editing) => (
  <Part icon="speaker" title="How it speaks">
    <Picks across={3} label="Style" value={props.value.handling.style} options={STYLES.map(([key, name]) => [key, STYLE_CARDS[key][0], name, STYLE_CARDS[key][1]] as const)} onChange={(style) => setter(props)({ style })} />
  </Part>
);

export function SharingChoice({ bare, ...props }: Editing & Bare) {
  const { value: { handling, note }, onChange, value } = props;
  return (
    <View style={{ gap: 12 }}>
      {!bare && <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Icon name="lock" /><T size="heading" style={{ flex: 1 }}>Information sharing</T></View>}
      {!bare ? <Picks across={3} label="Information sharing" value={handling.sharing ?? "each"} options={SHARING_TILES} onChange={(key) => setter(props)({ sharing: key === "each" ? undefined : key })} /> : <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
        {SHARING.map(([key, icon, title, text]) => <Option key={key} icon={icon} title={title} text={text} on={(handling.sharing ?? "each") === key} onPress={() => setter(props)({ sharing: key === "each" ? undefined : key })} />)}
      </View>}
      {!bare && handling.sharing !== "private" && <Field label="What it may tell callers" placeholder={EXAMPLE[handling.person ?? "personal"]} value={note} onChangeText={(to) => onChange({ ...value, note: to })} maxLength={400} multiline />}
    </View>
  );
}

const Collect = (props: Editing) => <View>{COLLECT.map(([key, text]) => <Toggle key={key} text={text} on={props.value.handling.collect.includes(key)} onChange={() => setter(props)({ collect: flip(props.value.handling.collect, key) })} />)}</View>;
const More = (props: Editing & Bare) => {
  const { person, questions = [] } = props.value.handling;
  return <Questions key={person} bare={props.bare} suggested={person ? SUGGESTED[person] : []} value={questions} onChange={(next) => setter(props)({ questions: next })} />;
};
export const AskChoice = (props: Editing) => <Part icon="question" title="What it asks"><Collect {...props} /><More {...props} /></Part>;
/** The same in two pages of the setup. */
export const CollectPage = (props: Editing) => <View style={box.card}><Collect {...props} /></View>;
export const MorePage = (props: Editing) => <View style={box.card}><More {...props} bare /></View>;

/** What happens after a call. The page of the setup adds one more switch. */
export const AfterPage = ({ children, ...props }: Editing & { children?: ReactNode }) => (
  <View style={box.card}><Toggle text="Add reminders for things to do" on={props.value.handling.reminders} onChange={(reminders) => setter(props)({ reminders })} />{children}</View>
);
export const AfterChoice = (props: Editing) => (
  <Part icon="bolt" title="After a call">
    <View>
      <Toggle text="Add reminders for things to do" on={props.value.handling.reminders} onChange={(reminders) => setter(props)({ reminders })} />
    </View>
  </Part>
);

/** All of it on one page, for changes. The setup shows the same parts one step at a time. */
const AnswerChoices = (props: Editing) => (
  <>
    <View style={{ gap: 12 }}><T size="heading">What do you use it for?</T><KindChoice {...props} tiles /></View>
    <WhenChoice {...props} />
    <MainLanguage {...props} />
    <StyleChoice {...props} />
    <AskChoice {...props} />
    <SharingChoice {...props} />
    <AfterChoice {...props} />
  </>
);

/** Suggested questions to switch on or off, and the person's own. */
function Questions({ suggested, value, onChange, bare }: Bare & { suggested: readonly string[]; value: string[]; onChange: (value: string[]) => void }) {
  const [words, setWords] = useState("");
  const [error, setError] = useState("");
  const add = () => {
    const one = words.replace(/\s+/g, " ").trim();
    if (!one) return;
    if (value.includes(one)) return setError("This question is already there.");
    if (value.length >= MOST_QUESTIONS) return setError(`Up to ${MOST_QUESTIONS} questions. Take one out first.`);
    onChange([...value, one]);
    setWords("");
    setError("");
  };
  const full = value.length >= MOST_QUESTIONS;
  return (
    <View style={{ gap: 8 }}>
      {!bare && <T size="strong">More questions</T>}
      {suggested.map((one) => <Toggle key={one} text={one} on={value.includes(one)} onChange={(on) => { if (on && full) return setError(`Up to ${MOST_QUESTIONS} questions. Take one out first.`); setError(""); onChange(on ? [...value, one] : value.filter((item) => item !== one)); }} />)}
      {value.filter((one) => !suggested.includes(one)).map((one) => (
        <View key={one} style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 10 }}>
          <T style={{ flex: 1 }}>{one}</T>
          <Quiet text="Remove" label={`Remove ${one}`} color={colors.errorText} onPress={() => { setError(""); onChange(value.filter((item) => item !== one)); }} />
        </View>
      ))}
      <Field label="Your own question" error={error} placeholder="Which class is your child in?" value={words} onChangeText={(text) => { setWords(text); setError(""); }} maxLength={LONGEST_QUESTION} returnKeyType="done" onSubmitEditing={add} />
      <Button text="Add question" color={colors.bg2} on={colors.primary} disabled={!words.trim()} onPress={add} />
    </View>
  );
}

const ABOUT = "Your phone decides which calls reach the AI.\n\nThe AI changes to the caller’s language by itself. It tells callers only what you allow.\n\nThe summary is always written. The AI never pays, books or promises anything for you.";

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
    <Flow title="AI Receptionist" side={<About title="AI Receptionist" text={ABOUT} />} onBack={onLeave} foot={<><Notice text={trouble} /><Forward text={busy ? "Saving" : "Save"} onPress={() => void save()} disabled={busy} arrow={false} /></>}>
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
  language: { flexGrow: 1, minWidth: 92, minHeight: 56, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.input, alignItems: "center", justifyContent: "center" },
  chosen: { borderColor: colors.primary, backgroundColor: "#e3eefe" },
  day: { flex: 1, minHeight: 48, borderRadius: 16, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", backgroundColor: colors.input },
});

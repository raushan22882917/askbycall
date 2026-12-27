import { useState } from "react";
import { Linking, Modal, View } from "react-native";
import { explain } from "@/lib/api";
import { recently } from "@/lib/assistant";
import { askCalendar, canReadCalendar, firstChoice, readCalendars } from "@/lib/calendar";
import { forgetChoice, keepChoice, readChoice } from "@/lib/calendarFile";
import { connectCalendar, disconnectCalendar, type Hears, type Knowledge } from "@/lib/knowledge";
import { DAYS, modeOf, toSend, wordsFor, type CalendarChoice, type CalendarEvent, type Mode, type Say } from "@/lib/says";
import { Choice } from "./Assistant";
import { box, Flow, Option, Part, Toggle } from "./Flow";
import { Icon, type IconName } from "./Icon";
import { Forward } from "./Intro";
import { Press } from "./Motion";
import { colors, Field, Notice, Quiet, T } from "./ui";

const WHO = [["trusted", "Trusted contacts"], ["public", "Everyone"]] as const;
const SAY: [Say, IconName, string, string][] = [
  ["busy", "lock", "Only busy or free", "Event names stay on your phone"],
  ["name", "calendar", "Event names", "Such as “Client meeting, 3 PM to 4 PM”"],
  ["place", "globe", "Names and places", "Also where the event is"],
];
const MODES: [Mode, string][] = [["busy", "Only busy"], ["name", "Name"], ["own", "My own words"], ["hide", "Do not use"]];
const SHOWN = 12;
const dayOf = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
const when = ({ from, to, whole }: CalendarEvent) => {
  const last = dayOf(new Date(Date.parse(to) - 1).toISOString());
  return whole ? (last === dayOf(from) ? "All day" : `All day, until ${last}`) : `${timeOf(from)} to ${last === dayOf(from) ? "" : `${last}, `}${timeOf(to)}`;
};
const left = { alignItems: "flex-start", paddingHorizontal: 0 } as const;

type Read = Awaited<ReturnType<typeof readCalendars>>;
type Link = Knowledge["calendar"];
type Run = (what: string, work: () => Promise<Knowledge>) => Promise<boolean>;

/** Connects the calendars of this phone. The person sees every event and chooses what is said before anything is sent. */
export function CalendarLink({ link, busy, run }: { link: Link; busy: boolean; run: Run }) {
  const [found, setFound] = useState<Read | null>(null);
  const [note, setNote] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [reading, setReading] = useState(false);
  if (!canReadCalendar) return null;

  async function look() {
    setNote("");
    setReading(true);
    try {
      const answer = await askCalendar();
      setBlocked(answer === "blocked");
      if (answer === "yes") setFound(await readCalendars());
      else setNote(answer === "blocked" ? "Calendar is off for AskByCall. Open settings, then Permissions, then Calendar." : "Your calendar is not connected. You can still write your free hours as a note.");
    } catch (error) {
      setNote(explain(error).message);
    }
    setReading(false);
  }
  const elsewhere = !!link?.choice && readChoice()?.id !== link.choice;

  return (
    <View style={{ gap: 4 }}>
      {link ? (
        <>
          <T>Calendar connected</T>
          <T size="small" color={colors.text2}>{`${link.named ? `Your AI can speak about ${link.named} ${link.named === 1 ? "event" : "events"}` : "Your AI says only busy or free"}. Updated ${recently(link.synced_at)}. It updates when you open the app.`}</T>
          {elsewhere && <T size="small" color={colors.errorText}>You chose the calendars on another phone. Tap Change to use this phone.</T>}
          <View style={{ flexDirection: "row", gap: 24 }}>
            <Quiet text={reading ? "Reading" : "Change"} label="Change calendar" disabled={busy || reading} onPress={() => void look()} style={left} />
            <Quiet text="Disconnect" label="Disconnect calendar" color={colors.errorText} disabled={busy || reading} onPress={() => void run("Deleting", disconnectCalendar).then((done) => done && forgetChoice())} style={left} />
          </View>
        </>
      ) : (
        <>
          <Quiet text={reading ? "Reading your calendar" : "Connect my calendar"} disabled={busy || reading} onPress={() => void look()} style={left} />
          <T size="small" color={colors.text2}>Google, Outlook, Samsung and other calendars on this phone. You choose what your AI says.</T>
        </>
      )}
      <Notice text={note} />
      {blocked && <Quiet text="Open settings" onPress={() => void Linking.openSettings()} style={left} />}
      {found && (
        <Modal animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setFound(null)}>
          <CalendarPage found={found} link={link} busy={busy} run={run} onRead={look} reading={reading} onClose={() => setFound(null)} />
        </Modal>
      )}
    </View>
  );
}

function CalendarPage({ found: { calendars, events }, link, busy, run, onRead, reading, onClose }: { found: Read; link: Link; busy: boolean; run: Run; onRead: () => Promise<void>; reading: boolean; onClose: () => void }) {
  const [choice, setChoice] = useState<CalendarChoice>(() => {
    const kept = readChoice();
    return kept && kept.id === link?.choice ? kept : firstChoice(calendars);
  });
  const [times, setTimes] = useState<Hears>(link?.permission ?? "trusted");
  const [names, setNames] = useState<Hears>(link?.names ?? "trusted");
  const [open, setOpen] = useState("");
  const [all, setAll] = useState(false);
  const [failed, setFailed] = useState("");
  const set = (part: Partial<CalendarChoice>) => setChoice((now) => ({ ...now, ...part }));
  const forEvent = (id: string, to: { mode: Mode; words?: string }) => setChoice((now) => ({ ...now, events: { ...now.events, [id]: to } }));

  const accounts = [...new Set(calendars.map(({ account }) => account))];
  const used = events.filter(({ calendar }) => choice.calendars.includes(calendar)).sort((a, b) => Date.parse(a.from) - Date.parse(b.from));
  const shown = all ? used : used.slice(0, SHOWN);
  const speaks = used.some((event) => wordsFor(event, choice));

  async function save() {
    setFailed("");
    // Choices for events that are over are not needed any more.
    const next = { ...choice, id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`, events: Object.fromEntries(Object.entries(choice.events).filter(([id]) => events.some((event) => event.id === id))) };
    if (!(await run("Saving", () => connectCalendar(toSend(events, next), times, times === "public" ? names : "trusted")))) return setFailed("This could not be saved. Please try again.");
    try { keepChoice(next); } catch { return setFailed("This phone could not keep your choice. Free some space and save again."); }
    onClose();
  }

  return (
    <Flow title="Your calendar" onBack={onClose} foot={<><Notice text={failed} /><Forward text={busy ? "Saving" : "Save"} arrow={false} disabled={busy || !choice.calendars.length} onPress={() => void save()} /></>}>
      <Part icon="calendar" title="Which calendars?">
        {accounts.map((account) => (
          <View key={account}>
            <T size="small" color={colors.text2}>{account}</T>
            {calendars.filter((one) => one.account === account).map(({ id, title }) => (
              <Toggle key={id} text={title} on={choice.calendars.includes(id)} onChange={(on) => set({ calendars: on ? [...choice.calendars, id] : choice.calendars.filter((one) => one !== id) })} />
            ))}
          </View>
        ))}
        <View>
          <T size="small" color={colors.text2}>One is missing? Turn on calendar sync for that account in your phone settings or in its app, then read again.</T>
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 24 }}>
            <Quiet text="Phone accounts" onPress={() => void Linking.sendIntent("android.settings.SYNC_SETTINGS").catch(() => Linking.openSettings())} style={left} />
            <Quiet text={reading ? "Reading" : "Read again"} disabled={reading} onPress={() => void onRead()} style={left} />
          </View>
        </View>
      </Part>

      <View style={{ gap: 12 }}>
        <T size="heading">What may your AI say?</T>
        <View accessibilityRole="radiogroup" style={{ gap: 10 }}>{SAY.map(([key, icon, title, text]) => <Option key={key} icon={icon} title={title} text={text} on={choice.say === key} onPress={() => set({ say: key })} />)}</View>
        <Choice fit label="Who may hear busy times" value={times} options={WHO} onChange={setTimes} />
        {speaks && times === "public" && <Choice fit label="Who may hear event names and your words" value={names} options={WHO} onChange={setNames} />}
      </View>

      <View style={{ gap: 12 }}>
        <View><T size="heading">{`Next ${DAYS} days`}</T><T color={colors.text2}>{used.length ? "Tap an event to change what your AI says about it. Health, bank and legal events say only “busy” until you change them." : "Nothing is planned in these calendars."}</T></View>
        {shown.length > 0 && (
          <View style={[box.card, { paddingVertical: 4, paddingHorizontal: 14 }]}>
            {shown.map((event, i) => {
              const key = `${event.id} ${event.from}`, on = open === key, mode = modeOf(event, choice), words = wordsFor(event, choice);
              const picked = choice.events[event.id]?.mode ?? mode;
              const says = mode === "hide" ? "Not used. Your AI may call this time free" : words ? `AI says: ${words}` : "AI says: busy";
              const first = i === 0 || dayOf(shown[i - 1].from) !== dayOf(event.from);
              return (
                <View key={key} style={i > 0 && { borderTopWidth: 1, borderTopColor: colors.bg2 }}>
                  {first && <T size="small" color={colors.primary} style={{ paddingTop: 10 }}>{dayOf(event.from)}</T>}
                  <Press accessibilityRole="button" accessibilityLabel={`${event.title || "No name"}, ${dayOf(event.from)}, ${when(event)}. ${says}`} accessibilityState={{ expanded: on }} onPress={() => setOpen(on ? "" : key)} style={{ minHeight: 56, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <View style={{ flex: 1 }}><T size="strong">{event.title || "No name"}</T><T size="small" color={colors.text2}>{when(event)}</T><T size="small">{says}</T></View>
                    <View style={{ transform: [{ rotate: on ? "90deg" : "0deg" }] }}><Icon name="chevron" size={18} color={colors.text2} /></View>
                  </Press>
                  {on && (
                    <View style={{ gap: 12, paddingBottom: 14 }}>
                      <Choice fit label="What your AI says" value={picked} options={event.title ? MODES : MODES.filter(([name]) => name !== "name")} onChange={(to) => forEvent(event.id, { ...choice.events[event.id], mode: to })} />
                      {picked === "own" && <Field label="Your words" placeholder="In a meeting. Please call after 5 PM" maxLength={120} value={choice.events[event.id]?.words ?? ""} onChangeText={(text) => forEvent(event.id, { mode: "own", words: text })} />}
                      {used.filter(({ id }) => id === event.id).length > 1 && <T size="small" color={colors.text2}>This counts for every repeat of this event.</T>}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
        {used.length > shown.length && <Quiet text={`Show all ${used.length} events`} onPress={() => setAll(true)} />}
      </View>
      <T size="small" color={colors.text2}>Guests and notes never leave your phone. Your AI cannot book or move anything.</T>
    </Flow>
  );
}

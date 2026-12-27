// What the AI may say about the events of a calendar. The choice stays on this phone.

export type Say = "busy" | "name" | "place";
export type Mode = "busy" | "name" | "own" | "hide";
export type CalendarChoice = { /** Also saved with the account, so an old choice or another phone never changes it. */ id: string; calendars: string[]; say: Say; /** What was chosen for one event, and for all its repeats. */ events: Record<string, { mode: Mode; words?: string }> };
export type CalendarEvent = { id: string; calendar: string; title: string; place: string; from: string; to: string; whole: boolean; /** The calendar app marks it as free time. */ free: boolean; private: boolean };
export type Times = [string, string][];

export const DAYS = 30;
const MOST = 300, LONGEST = 120;
/** For these only "busy" is said, until the person chooses otherwise. */
const SENSITIVE = /\b(hospital|clinic|medical|doctor|dr|dentist|therapy|therapist|surgery|scan|blood test|lab test|pregnan\w*|court|lawyer|police|bank|loan|salary|interview|otp|password|pin)\b|अस्पताल|डॉक्टर|दवा|जांच|कोर्ट|वकील|बैंक|वेतन|इंटरव्यू/iu;

/** How this event is treated: as chosen for it, or else as chosen for all. */
export function modeOf(event: CalendarEvent, { say, events }: CalendarChoice): Mode {
  const own = events[event.id];
  if (own) return own.mode === "own" && !own.words?.trim() ? "busy" : own.mode;
  if (event.free) return "hide";
  return say === "busy" || event.private || !event.title || SENSITIVE.test(`${event.title} ${event.place}`) ? "busy" : "name";
}

/** The words about it, or an empty text when only "busy" is said. */
export function wordsFor(event: CalendarEvent, choice: CalendarChoice) {
  const mode = modeOf(event, choice);
  if (mode === "own") return choice.events[event.id].words!.trim().slice(0, LONGEST);
  if (mode !== "name") return "";
  return (choice.say === "place" && event.place ? `${event.title}, at ${event.place}` : event.title).slice(0, LONGEST);
}

/** Everything that leaves the phone. */
export function toSend(all: CalendarEvent[], choice: CalendarChoice, now = Date.now()) {
  const used = all.filter((event) => choice.calendars.includes(event.calendar) && modeOf(event, choice) !== "hide").sort((a, b) => Date.parse(a.from) - Date.parse(b.from));
  // A very full calendar is sent for fewer days, so a day that was cut off is never called free.
  const days = used.length > MOST ? Math.max(1, Math.floor((Date.parse(used[MOST].from) - now) / 86_400_000)) : DAYS;
  const kept = used.slice(0, MOST);
  return {
    days, choice: choice.id,
    busy: kept.map(({ from, to }) => [from, to]) as Times,
    named: kept.flatMap((event): [string, string, string][] => { const words = wordsFor(event, choice); return words ? [[event.from, event.to, words]] : []; }),
  };
}

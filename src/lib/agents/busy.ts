// Turns the busy times of a person's calendar into words for the AI. Only times come here, never what an event is about.

const HOUR = 3_600_000, DAY = 24 * HOUR;
const DAYS = 7;
const MOST_SPANS = 300, MOST_A_DAY = 6;
const STALE = 3 * DAY; // Older times may be wrong, so the AI does not use them.
const INDIA = 5.5 * HOUR;

export type Span = [number, number];
export type BusyCalendar = { busy: Span[]; permission: "public" | "trusted"; synced_at: string };

/** Keeps real times of the coming days, in order, and joins those that touch. Null when it is not a list of times. */
export function cleanBusy(value: unknown, now = Date.now()): Span[] | null {
  if (!Array.isArray(value) || value.length > MOST_SPANS) return null;
  const from = now - DAY, to = now + (DAYS + 1) * DAY;
  const spans: Span[] = [];
  for (const one of value) {
    if (!Array.isArray(one) || one.length !== 2) return null;
    const [start, end] = one.map((time) => (typeof time === "string" ? Date.parse(time) : NaN));
    if (Number.isNaN(start) || Number.isNaN(end)) return null;
    if (end > start && end > from && start < to) spans.push([Math.max(start, from), Math.min(end, to)]);
  }
  return joined(spans.sort((a, b) => a[0] - b[0]));
}

const joined = (spans: Span[]) => spans.reduce<Span[]>((all, [start, end]) => {
  const last = all.at(-1);
  if (last && start <= last[1]) last[1] = Math.max(last[1], end);
  else all.push([start, end]);
  return all;
}, []);

const say = (time: number, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...options }).format(time);
const clock = (time: number) => say(time, { hour: "numeric", minute: "2-digit", hour12: true }).replace(":00", "").replace(/\s?([ap])\.?m\.?/i, (_, letter: string) => ` ${letter.toUpperCase()}M`);
const dayName = (time: number) => say(time, { weekday: "long", day: "numeric", month: "long" }).replace(",", "");

/** What the AI may know of the calendar in this call. Empty when it is not for this caller, or too old to trust. */
export function busyWords(calendar: BusyCalendar | null | undefined, trusted: boolean, now = Date.now()) {
  if (!calendar || (calendar.permission !== "public" && !trusted) || now - Date.parse(calendar.synced_at) > STALE) return "";
  const today = Math.floor((now + INDIA) / DAY) * DAY - INDIA;
  const days = Array.from({ length: DAYS }, (_, i) => {
    const start = today + i * DAY, end = start + DAY;
    const spans = calendar.busy.flatMap(([from, to]): Span[] => (to > Math.max(start, now) && from < end ? [[Math.max(from, start), Math.min(to, end)]] : []));
    const name = `${dayName(start)}${i === 0 ? ", today" : i === 1 ? ", tomorrow" : ""}`;
    if (!spans.length) return `${name}: nothing planned.`;
    if (spans[0][0] === start && spans[0][1] === end) return `${name}: busy all day.`;
    // A very full day is told as one long busy time at its end, so nothing busy is ever called free.
    const told = spans.length > MOST_A_DAY ? [...spans.slice(0, MOST_A_DAY - 1), [spans[MOST_A_DAY - 1][0], spans.at(-1)![1]] as Span] : spans;
    return `${name}: busy ${told.map(([from, to]) => `${clock(from)} to ${to === end ? "midnight" : clock(to)}`).join(", ")}.`;
  });
  return `Busy times from the calendar, read on ${dayName(Date.parse(calendar.synced_at))} at ${clock(Date.parse(calendar.synced_at))}. Only the times are known, not the reason.\n${days.join("\n")}\nA time that is not busy is not a promise. Nothing can be booked in this call. The time a caller wants is taken as a message.`;
}

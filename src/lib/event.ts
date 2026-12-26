import { saidDays } from "./agents/check";
import type { Report } from "./agents/types";

// Turns a finished report into a calendar entry and into text to share. A time that is not clear is never guessed: the entry then takes the whole day.

export type Entry = { title: string; notes: string; day: string; /** Minutes after midnight in India. Null means the whole day. */ at: number | null };
/** What the report itself does not know. `played` means that a second AI was the other person. */
export type About = { who: string; test: boolean; played?: boolean };

const MONTHS = ["jan(?:uary)?|जनवरी", "feb(?:ruary)?|फ़रवरी|फरवरी", "mar(?:ch)?|मार्च", "apr(?:il)?|अप्रैल", "may|मई", "june?|जून", "july?|जुलाई", "aug(?:ust)?|अगस्त", "sept?(?:ember)?|सितंबर|सितम्बर", "oct(?:ober)?|अक्टूबर|अक्तूबर", "nov(?:ember)?|नवंबर|नवम्बर", "dec(?:ember)?|दिसंबर|दिसम्बर"];
const LENGTH = 30;
const DAY = 86_400_000;
const two = (number: number) => String(number).padStart(2, "0");
const digits = (text: string) => text.replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x966));

/** The one day a text names, or null when it names none or more than one. */
function dayIn(text: string, today: string): string | null {
  const [year, month] = today.split("-").map(Number);
  const found = new Set<string>();
  MONTHS.forEach((names, i) => {
    for (const [, before, wrote, after, wroteAfter] of text.matchAll(new RegExp(`(?<![\\p{L}\\d])(?:(\\d{1,2})(?:st|nd|rd|th)? (?:${names})(?![\\p{L}\\p{M}])(?:,? (20\\d\\d)(?!\\d))?|(?:${names}) (\\d{1,2})(?:st|nd|rd|th)?(?![\\d:])(?:,? (20\\d\\d)(?!\\d))?)`, "giu"))) {
      const away = i + 1 - month;
      const date = `${wrote ?? wroteAfter ?? (away < -6 ? year + 1 : away > 6 ? year - 1 : year)}-${two(i + 1)}-${two(Number(before ?? after))}`;
      const time = Date.parse(`${date}T00:00:00Z`);
      if (!Number.isNaN(time) && new Date(time).toISOString().startsWith(date)) found.add(date);
    }
  });
  if (found.size) return found.size === 1 ? [...found][0] : null;
  // "Next Monday" can be this one or the one after it.
  if (/\bnext\b|अगले|अगली/iu.test(text)) return null;
  // A weekday is the nearest one. "Day after tomorrow" also has the word "tomorrow" in it.
  const days = saidDays(text.replace(/day after tomorrow/gi, "परसों"), today).filter((day) => Date.parse(day) - Date.parse(today) < 7 * DAY);
  return days.length === 1 ? days[0] : null;
}

/** The one clock time a text names. "After 5 PM" and "5 to 7 PM" are no exact time. */
function timeIn(whole: string): number | null {
  const text = whole.replace(/day after tomorrow/gi, "");
  if (/\b(after|before|until|till|between|from|around|about)\b|(के बाद|से पहले|तक|के बीच|लगभग|करीब)/iu.test(text)) return null;
  const found = new Set<number>();
  for (const [, hour, minute, half] of text.matchAll(/(?<![\d:.])(\d{1,2})(?:[:.](\d\d))?\s*([ap])\.?m\b/gi)) if (Number(hour) >= 1 && Number(hour) <= 12 && Number(minute ?? 0) < 60) found.add(((Number(hour) % 12) + (/p/i.test(half) ? 12 : 0)) * 60 + Number(minute ?? 0));
  for (const [, part, hour, minute] of text.matchAll(/(सुबह|दोपहर|शाम|रात)\s+(?:के\s+)?(\d{1,2})(?:[:.](\d\d))?\s*बजे/gu)) {
    const said = Number(hour);
    // Twelve at night belongs to two days, so it stays open.
    if (said < 1 || said > 12 || (part === "रात" && (said === 12 || said < 7))) continue;
    found.add(((said % 12) + (part === "सुबह" || (part === "दोपहर" && said === 11) ? 0 : 12)) * 60 + Number(minute ?? 0));
  }
  // "5 to 7 PM" and "5-7 PM" name two times, but only one has its PM.
  return found.size === 1 && !/\d\s*(-|–|to|से)\s*\d/iu.test(text) ? [...found][0] : null;
}

/** Null when there is no clear day, when the day is over, or when something was cancelled. */
export function entryFrom(report: Report, { who, test, played }: About, called: string, today = called): Entry | null {
  if (report.kind === "incoming" ? report.spam : report.agreed?.action === "cancel") return null;
  const when = digits(report.when ?? "");
  const said = dayIn(when, called);
  const day = said ?? report.follow_up_date;
  if (!day || day < today) return null;
  const booked = report.kind === "outgoing" && !!report.agreed && !!said;
  const notes = [played ? "A second AI played the other person. Nobody real was asked." : test && "This was a test call. No real phone rang.", report.summary, report.when && `When: ${report.when}`, !booked && report.kind === "outgoing" && "This is not a confirmed booking.", report.check.length > 0 && CHECK, "Written by AI from the words of the call."];
  return { title: `${test ? "Test: " : ""}${booked ? "Booked" : "Reminder"}: ${who}`, notes: notes.filter(Boolean).join("\n"), day, at: said ? timeIn(when) : null };
}
const CHECK = "Some details did not match the words of the call. Please check them.";

/** Start and end as both calendars want them: UTC for a time, plain days for a whole day. */
function span({ day, at }: Entry): [string, string] {
  const start = Date.parse(`${day}T00:00:00Z`);
  const write = (time: number) => new Date(time).toISOString().replace(/[-:]|\.\d+/g, "");
  if (at === null) return [write(start).slice(0, 8), write(start + DAY).slice(0, 8)];
  const time = start + (at - 330) * 60_000;
  return [write(time), write(time + LENGTH * 60_000)];
}

export const googleLink = (entry: Entry) =>
  `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: entry.title, dates: span(entry).join("/"), details: entry.notes })}`;

/** A calendar file. Lines are at most 75 bytes long, and a letter is never cut in two. */
export function calendarFile(entry: Entry, id: string, now = new Date()): string {
  const safe = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
  const [start, end] = span(entry);
  const type = entry.at === null ? ";VALUE=DATE" : "";
  const fold = (line: string) => {
    const size = new TextEncoder();
    let all = "", used = 0;
    for (const letter of line) {
      const bytes = size.encode(letter).length;
      if (used + bytes > 74) { all += "\r\n "; used = 1; }
      all += letter;
      used += bytes;
    }
    return all;
  };
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AskByCall//EN", "BEGIN:VEVENT", `UID:${id}@askbycall`, `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, "")}`, `DTSTART${type}:${start}`, `DTEND${type}:${end}`, `SUMMARY:${safe(entry.title)}`, `DESCRIPTION:${safe(entry.notes)}`, "END:VEVENT", "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}

const DID = { book: "Booked", change: "Changed", cancel: "Cancelled" };
/** The report as plain text, for a message to someone else. */
export function reportText(report: Report, { who, test, played }: About): string {
  const facts: [string, string | null][] = report.kind === "incoming"
    ? [["Caller", report.caller_name], ["From", report.organization], ["Number", report.caller_phone], ["Reason", report.reason], ["Message", report.message], ["When", report.when], ["Amount", report.amount], ["They will", report.commitment]]
    : [["When", report.when], ["Price", report.price], ["Next step", report.next]];
  const found = facts.filter(([, value]) => value).map(([name, value]) => `${name}: ${value}`);
  return [
    `AskByCall report: ${who}`,
    played ? "Test call. A second AI played the other person. Nobody real was asked." : test && "Test call. No real phone rang.",
    `\n${report.summary}`,
    report.kind === "outgoing" && report.answers.length > 0 && `\n${report.answers.map(({ question, answer }) => `${question}\n${answer ?? "Not answered"}`).join("\n")}`,
    found.length > 0 && `\n${found.join("\n")}`,
    report.kind === "outgoing" && `\n${report.agreed ? `${DID[report.agreed.action]}, in their words: ${report.agreed.words}` : "No confirmed booking."}`,
    report.check.length > 0 && `\n${CHECK}`,
    "\nWritten by AI from the words of the call.",
  ].filter(Boolean).join("\n");
}

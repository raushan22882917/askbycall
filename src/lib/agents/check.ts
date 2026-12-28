import { numbers, plain, UNSURE } from "../proof";
import { writtenIn } from "./language";
import type { Said } from "./types";

// Checks what the models wrote against the words of the call. The model gives an opinion, the code decides.

const WORDS: Record<string, number> = {
  एक: 1, दो: 2, तीन: 3, चार: 4, पांच: 5, पाँच: 5, छह: 6, छः: 6, सात: 7, आठ: 8, नौ: 9, दस: 10, ग्यारह: 11, बारह: 12, सौ: 100, हज़ार: 1000, हजार: 1000,
  साढ़े: 30, सवा: 15, पौने: 45, डेढ़: 5, ढाई: 5,
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, panch: 5, paanch: 5, che: 6, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10, gyarah: 11, barah: 12, sau: 100, hazar: 1000, hazaar: 1000, sadhe: 30, saadhe: 30,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, hundred: 100, thousand: 1000, half: 30, quarter: 15,
};

const SMALL = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");

/** English numbers of more than one word: "eight hundred and fifty" is 850, and "five thirty" is 5 and 30. */
function spokenEnglish(text: string) {
  const found: number[] = [];
  let whole = 0, part = -1; // -1 means no number is open
  const close = () => { if (part >= 0 || whole) found.push(whole + Math.max(part, 0)); whole = 0; part = -1; };
  for (const word of text.toLowerCase().split(/[^a-z]+/).filter(Boolean)) {
    const value = SMALL.includes(word) ? SMALL.indexOf(word) : TENS.includes(word) ? (TENS.indexOf(word) + 2) * 10 : -1;
    if (value >= 0) {
      const fits = part < 0 || (part >= 100 && part % 100 === 0) || (value < 10 && part % 100 >= 20 && part % 10 === 0);
      if (!fits) close();
      part = Math.max(part, 0) + value;
    } else if (word === "hundred") part = Math.max(part, 1) * 100;
    else if (word === "thousand" || word === "lakh") { whole += Math.max(part, 1) * (word === "lakh" ? 100_000 : 1000); part = -1; }
    else if (word !== "and") close();
  }
  close();
  return found;
}

/** All numbers in a text, also small ones said as words. "1,500" is one number. */
export function heardNumbers(text: string) {
  const together = text.replace(/(\d),(?=\d{2,3})/g, "$1");
  const found = [...numbers(together), ...spokenEnglish(together), ...together.toLowerCase().split(/[^\p{L}\p{M}]+/u).flatMap((word) => WORDS[word.normalize("NFC")] ?? [])];
  for (const [i, number] of [...found].entries()) if ([100, 1000].includes(found[i + 1]) && number < 100) found.push(number * found[i + 1]);
  return found;
}

/** True if the text has a number that is not in what is known. 18:30 and 6:30 are the same time. */
export function madeUpNumber(text: string, known: string) {
  const allowed = new Set([0, 1, ...heardNumbers(known)]);
  for (const number of [...allowed]) if (number > 0 && number <= 12) allowed.add(number + 12);
  return numbers(text.replace(/(\d),(?=\d{2,3})/g, "$1")).some((number) => !allowed.has(number) && !allowed.has(number + 12));
}

/** Models sometimes change one digit of a long number. If only one number from the call is that close, it is put back. */
export function fixNumbers<T extends string | null>(text: T, heard: string): T {
  const said = [...new Set(heard.match(/\d{4,}/g) ?? [])];
  return (text && text.replace(/\d{4,}/g, (number) => {
    if (said.includes(number)) return number;
    const close = said.filter((other) => other.length === number.length && [...other].filter((digit, i) => digit !== number[i]).length <= 2);
    return close.length === 1 ? close[0] : number;
  })) as T;
}

/** Whole phone numbers, also with spaces or dashes in them. A date such as 2026-12-28 is not one. */
const PHONE = /(?<![\d-])(?!\d{4}-\d{2}-\d{2})\+?\d(?:[ -]?\d){9,12}(?![\d-])/g;
const lastTen = (phone: string) => phone.replace(/\D/g, "").slice(-10);
/** A wrong phone number is worse than none. If the call has only one, any other number that was written is replaced by it. */
export function fixPhones<T extends string | null>(text: T, heard: string): T {
  const said = [...new Map((heard.match(PHONE) ?? []).map((phone) => [lastTen(phone), phone])).values()];
  return (text && text.replace(PHONE, (phone) => (said.length === 1 && lastTen(said[0]) !== lastTen(phone) ? said[0] : phone))) as T;
}

/** Every word of the call, with the English of the languages we cannot read ourselves. */
export const allWords = (lines: Said[]) => lines.map((line) => `${line.content} ${line.english ?? ""}`).join(" ");

/** The fields with numbers that were never said, so the person can check them. */
export const doubtful = (fields: Record<string, string | null>, known: string) => Object.keys(fields).filter((name) => fields[name] && madeUpNumber(fields[name], known));

/** The other person's own words on that line, or null. */
export function wordsOn(lines: Said[], number: number) {
  const line = lines[number - 1];
  return line?.speaker === "person" && plain(line.content) ? line.content : null;
}
/** The same words, with their English, for the checks below. */
export const meaningOn = (lines: Said[], number: number) => (wordsOn(lines, number) === null ? null : allWords([lines[number - 1]]));
export const unsure = (words: string) => UNSURE.test(plain(words));

const SAID_DONE = /(?<!fully |already |all )\b(booked|confirmed|done|scheduled|reserved|placed|changed|moved|rescheduled|cancell?ed)\b|बुक (हो|कर)|पक्क|कन्फ|कंफ|हो (गई|गया|गयी)|कर (दी|दिया|दूँ|ली)|बदल|रद्द/i;
/** "Shall I book it?" has the word, but a question proves nothing. */
const told = (words: string) => (words.match(/[^.!?।]+[.!?।]*/g) ?? []).filter((one) => !one.includes("?")).join(" ");
/** The line that proves a booking. The model sometimes points at the offer before it, so then the last line that says it is done is taken. */
export function doneLine(lines: Said[], number: number) {
  const proves = (at: number) => { const words = meaningOn(lines, at); return !!words && SAID_DONE.test(told(words)) && !unsure(words); };
  if (proves(number)) return number;
  return lines.map((_, i) => i + 1).findLast(proves) ?? number;
}

/** Asks up to three times while the answer has mistakes that the code can see, and keeps the best one. */
export async function careful<T>(read: (again: boolean) => Promise<T>, mistakes: (answer: T) => number) {
  let best = await read(false);
  for (let again = 0; again < 2 && mistakes(best); again++) {
    const next = await read(true).catch(() => best);
    if (mistakes(next) < mistakes(best)) best = next;
  }
  return best;
}

const WEEK = ["sunday|रविवार|इतवार|संडे", "monday|सोमवार|मंडे", "tuesday|मंगलवार|ट्यूज़डे", "wednesday|बुधवार", "thursday|गुरुवार|बृहस्पतिवार", "friday|शुक्रवार|फ्राइडे", "saturday|शनिवार|सैटरडे"];
const TODAY = "today|tonight|this (?:morning|afternoon|evening)|आज|aaj";
const NEAR = [`${TODAY}|अभी|तुरंत|right now`, "tomorrow|कल|kal", "day after tomorrow|परसों|parso"];

const names = (words: string | undefined, heard: string) => !!words && new RegExp(`(^|\\P{L})(${words})(?=\\P{L}|$)`, "iu").test(heard);

/** The days of the next week and a half that somebody really named. Models like to add a date nobody said. Someone who says "Monday" on a Monday means the next one, unless they also say "today". */
export function saidDays(heard: string, today: string) {
  const start = Date.parse(`${today}T00:00:00Z`);
  const count = new Set(heardNumbers((heard.match(/\S+\s+(days?|दिन|din)(?=\P{L}|$)/giu) ?? []).join(" ")));
  // Our own greeting says "not available right now", so "now" does not make it today.
  const nextOne = names(WEEK[new Date(start).getUTCDay()], heard) && !names(TODAY, heard);
  return Array.from({ length: 10 }, (_, i) => new Date(start + i * 86_400_000))
    .filter((day, i) => count.has(i) || (names(NEAR[i], heard) && !(i === 0 && nextOne)) || (i > 0 && names(WEEK[day.getUTCDay()], heard)))
    .map((day) => day.toISOString().slice(0, 10));
}
/** Those days as text, so their numbers count as said. */
export const daysAsText = (days: string[]) => days.join(" ");

/** True if someone clearly said that nothing may be written down. A wrong guess here would throw a message away. */
export const refusesNotes = (words: string | null) =>
  !!words && /(नहीं|ना |मत|not|n't|never|mat |nahi)/i.test(words) && /(लिख|नोट|सेव|रिकॉर्ड|रिकार्ड|write|writ|note|sav(e|ing)|record|likh)/i.test(words);

/** "Do not write this down", said plainly in English or read through its English. Found without the model, which sometimes misses it. */
const PLAINLY = /\b(do not|don['’]t|never|must not|should not|shouldn['’]t|no need to|not want (you )?to|not want (it|this|that|anything|my \w+)( to be)?)( (?!forget|worry)\w+){0,4} (write|written|record|recorded|save|saved|noted?)\b/i;
export const plainlyRefuses = (lines: Said[]) => lines.some((line) => line.speaker === "person" && PLAINLY.test(line.english ?? line.content));

/** Whole sentences in the wrong language. */
export const wrongLanguage = (texts: (string | null)[], reader: string) => texts.filter((text) => text && text.trim().split(/\s+/).length > 3 && writtenIn(text) !== reader).length;

/** "I cannot say yet" is a reply, but not an answer. */
export const noAnswer = (text: string) =>
  /(can ?not|can't|unable to|will not) (tell|say|give|confirm)|(do not|don't|does not|doesn't|did not|not) know|depends on|not sure|not (yet )?(decided|confirmed)|(decided|known|told|clear) (only )?(after|once|when) |नहीं बता|पता नहीं|नहीं पता|निर्भर|देखने के बाद|देखकर (ही )?(पता|बता|चल)/i.test(text);

/** A real date from today up to a year ahead that was named in the call, or null. */
export function futureDate(value: string | null, today: string, heard: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const time = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== value) return null;
  const days = (time - Date.parse(`${today}T00:00:00Z`)) / 86_400_000;
  const nextWeek = new Date(time + 7 * 86_400_000).toISOString().slice(0, 10);
  if (days === 0 && !names(TODAY, heard) && saidDays(heard, today).includes(nextWeek)) return nextWeek; // "Monday", said on a Monday.
  const said = saidDays(heard, today).includes(value) || heardNumbers(heard).includes(Number(value.slice(8)));
  return days >= 0 && days <= 366 && said ? value : null;
}

/** Our label for the person in the script sometimes slips into a report. */
export const noLabel = (text: string) =>
  text.replace(/\b(?:[Tt]he )?OTHER\b(?: person\b)?/g, (_, at: number) => (/[\u0900-\u097f]/.test(text) ? "सामने वाले" : /(^|[.!?]\s+)$/.test(text.slice(0, at)) ? "The other person" : "the other person"))
    .replace(/(^|[।.!?]\s*)अन्य (?=(?:ने|को|से|का|की|के) )/g, "$1सामने वाले "); // The label, translated by the model.

const MONTHS = "January February March April May June July August September October November December".split(" ");

/** The model sometimes slips in a year, such as "27 December 2006". A past or broken year that nobody said becomes the year nearest to today. */
export function rightYears(written: string, heard: string, today: string): string {
  const [year, month] = today.split("-").map(Number);
  return written.replace(new RegExp(`\\b(\\d{1,2} (${MONTHS.join("|")}) )(19\\d\\d|20\\d\\d?)\\b(?!:|,\\d|\\s*([AP]M|rupees|people))`, "g"), (whole, day, name, wrote) => {
    if (Number(wrote) >= year || heard.includes(wrote)) return whole;
    const away = MONTHS.indexOf(name) + 1 - month;
    return `${day}${away < -6 ? year + 1 : away > 6 ? year - 1 : year}`;
  });
}
const DAYS = "Sunday Monday Tuesday Wednesday Thursday Friday Saturday".split(" ");
/** "Monday, 29 December" when Monday is the 28th. People say the weekday, and the model works out the date, so the weekday wins. */
export function rightDays(written: string, today: string): string {
  const start = Date.parse(`${today}T00:00:00Z`);
  return written.replace(new RegExp(`\\b(${DAYS.join("|")})(,? )(\\d{1,2}) (${MONTHS.join("|")})( \\d{4})?\\b`, "g"), (whole, name, gap, date, month, wrote) => {
    const year = Number(wrote ?? today.slice(0, 4));
    // Without a year it may be early next year.
    const right = (at: number) => new Date(Date.UTC(at, MONTHS.indexOf(month), Number(date))).getUTCDay() === DAYS.indexOf(name);
    if (right(year) || (!wrote && right(year + 1))) return whole;
    const near = Array.from({ length: 7 }, (_, i) => new Date(start + i * 86_400_000)).find((day) => day.getUTCDay() === DAYS.indexOf(name))!;
    return `${name}${gap}${near.getUTCDate()} ${MONTHS[near.getUTCMonth()]}${wrote ? ` ${near.getUTCFullYear()}` : ""}`;
  });
}

/** "2026-12-27T18:00:00" as people write it: "27 December 2026, 6 PM". */
const plainDates = (text: string) =>
  text.replace(/\b(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?(?!\d)/g, (whole, year, month, day, hour, minute) => {
    if (!MONTHS[month - 1]) return whole;
    const time = hour && `, ${hour % 12 || 12}${minute === "00" ? "" : `:${minute}`} ${hour < 12 ? "AM" : "PM"}`;
    return `${Number(day)} ${MONTHS[month - 1]} ${year}${time ?? ""}`;
  });

const FIELD = "(?:when|price|extra|availability|available|summary|next|outside|amount|message|reason|agreed)";
const OWN_NAME = new RegExp(`^["']?${FIELD}["']?\\s*[:=]\\s*`, "i");
/** Models sometimes write the names of our fields, or half of their JSON, into an answer. Nobody should have to read that. */
export const broken = (text: string | null | undefined) =>
  !!text && (/[{}]|"\s*:|\\[nu"]|\bJSON\b|\b(null|undefined)\b/.test(text) || new RegExp(`(^|[,;.{(]\\s*)["']?${FIELD}["']?\\s*[:=]`, "i").test(text.replace(OWN_NAME, "")) || new RegExp(`^${FIELD} (nothing|none|null)[.]?$`, "i").test(text.trim()));

/** The text of a field, or null. Models like to write "none" or "not mentioned" instead of leaving it empty. */
export function orNull(value: string | null | undefined) {
  if (broken(value)) return null;
  const text = value && plainDates(noLabel(value.trim().replace(OWN_NAME, "")));
  return !text || /^(null|none|nothing|n\/?a|nil|unknown|-+|not (mentioned|given|said|provided|specified|available|applicable).*|no .{0,20}(mentioned|given|provided).*|नहीं बताया.*|कोई नहीं)[.।]?$/i.test(text) ? null : text;
}

/** The same, with the English of the lines that have it. */
export const inEnglish = (lines: Said[]) => script(lines.map((line) => ({ ...line, content: line.english ?? line.content })));
export const script = (lines: Said[]) => lines.map((line, i) => `${i + 1}. ${line.speaker === "ai" ? "AI" : "OTHER"}: ${line.content.replace(/\s+/g, " ")}`).join("\n");

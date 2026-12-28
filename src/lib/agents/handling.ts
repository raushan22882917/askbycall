// How the person wants their calls answered, from the setup in the app.

import { cleanQuestions, PEOPLE, type Person } from "./questions";

export const AVAILABILITY = ["always", "unanswered", "unavailable", "schedule"] as const;
export const STYLES = ["friendly", "formal", "brief"] as const;
export const DETAILS = ["name", "company", "reason", "time", "number"] as const;

/** `when`, `days` and the times are kept for real calls. A test call is always answered. */
export type Handling = {
  when: (typeof AVAILABILITY)[number];
  days: number[]; // 0 is Sunday
  from: string; // 09:00
  to: string;
  style: (typeof STYLES)[number];
  collect: (typeof DETAILS)[number][];
  reminders: boolean;
  person?: Person; // What kind of person it is. It only chose the first questions.
  sharing?: "trusted" | "private"; // Narrower than what each note allows. Missing means that each note decides.
  questions?: string[]; // Asked besides the list above.
};

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Only known choices are kept. Null when something is wrong. */
export function cleanHandling(input: unknown): Handling | null {
  if (!input || typeof input !== "object") return null;
  const { when, days, from, to, style, collect, reminders, person, questions, sharing } = input as Record<string, unknown>;
  const asked = cleanQuestions(questions);
  if (!asked) return null;
  const handling = {
    when, from, to, style, reminders: reminders !== false,
    days: [0, 1, 2, 3, 4, 5, 6].filter((day) => Array.isArray(days) && days.includes(day)),
    collect: DETAILS.filter((detail) => Array.isArray(collect) && collect.includes(detail)),
    ...(PEOPLE.some(([key]) => key === person) && { person }), ...((sharing === "trusted" || sharing === "private") && { sharing }), ...(asked.length > 0 && { questions: asked }),
  } as Handling;
  const fine = AVAILABILITY.includes(handling.when) && STYLES.includes(handling.style) && typeof from === "string" && TIME.test(from) && typeof to === "string" && TIME.test(to);
  return fine && (when !== "schedule" || (handling.days.length > 0 && from !== to)) ? handling : null;
}

const MANNER = {
  friendly: "One short, warm, everyday sentence, or two at most, together under 25 words.",
  formal: "One short, formal and very polite sentence, or two at most, together under 25 words, as in a good office. Use the respectful form of the language.",
  brief: "One plain sentence, under 12 words. Go straight to the next question, without repeating what the caller said.",
};
export const manner = (handling?: Handling | null) => MANNER[handling?.style ?? "friendly"];

/** What the person wrote for callers is told to nobody, or only to trusted contacts, if they chose so. */
export const mayTell = (handling: Handling | null | undefined, trusted: boolean) => !handling?.sharing || (handling.sharing === "trusted" && trusted);

/** Seconds. From `closing` the AI asks nothing new, and its first reply after `last` is the goodbye. So a call that someone keeps going ends at about two minutes. */
export const PACE = { closing: 75, last: 95 };
/** The AI on a real phone has no clock, so it is also told how to be quick. */
const QUICK = `Keep the whole call under two minutes. What the caller says first often answers several of these, so ask only for what is still missing, the most important first. Do not comment on each answer or say it back: go straight to the next question. As soon as you know who called, what they want and what must be done, stop asking and finish.`;

/** The list of what to ask. What the person switched off is not on it, but is still noted if the caller says it. */
export function toFindOut(name: string, handling?: Handling | null) {
  const asks = (detail: Handling["collect"][number]) => !handling || handling.collect.includes(detail);
  const off = [!asks("name") && "who they are", !asks("reason") && "why they call", !asks("time") && "a day, time, price or amount", !asks("number") && "their phone number or a callback number"].filter(Boolean);
  return [
    asks("name") && "- Who is calling. Ask only for their name",
    handling?.collect.includes("company") ? "- Which company or place they call from, only if the call is about work" : "- Do not ask which company or place they call from. If they say it, note it",
    asks("reason") ? `- Why they call, and the message for ${name}` : `- The message for ${name}`,
    asks("time") && "- The day, time, price or amount, if there is one",
    `- What ${name} must do${asks("time") ? ", and by when" : ""}`,
    asks("number") && "- A number to call back, only if a call back is needed",
    handling?.questions?.length && `Then ask these too, in the caller's language and one at a time, even if that makes more than three questions. Keep each under 10 words. Skip one that does not fit this call or is already answered:\n${handling.questions.map((one) => `- ${one}`).join("\n")}`,
    off.length && `Never ask for ${off.join(", or ")}. If the caller says it anyway, note it.`,
    QUICK,
  ].filter(Boolean).join("\n");
}

/** The person added the AI to a call they are already in, so it listens instead of taking a message. */
export const joining = (name: string) => ({
  manner: "Speak as little as possible. After your first sentence, answer only when someone speaks to the assistant directly, in under 12 words.",
  find_out: `Nothing. Ask no questions. ${name} and another person are talking to each other, and ${name} added you to take notes.`,
  knowledge: "Nothing is written here. If someone asks you something, say that you only take notes.",
  wishes: `${name} IS on this call, so never say that they cannot answer, and do not take a message. In your first sentence say that you are ${name}'s AI assistant, that you take notes of this call, and that anyone can say no. Then stay quiet and let them talk. If anyone does not want notes, say that is fine, say goodbye and end the call.`,
});

/** A call to the shared number, when nobody can be sure whose it is. The AI knows nothing and promises nothing. */
export const NOBODY = {
  owner_name: "the person you called",
  manner: "Friendly and short.",
  find_out: "Nothing. Ask no questions.",
  knowledge: "Nothing is written here. You do not know who was called.",
  wishes: "Say that you are an AI assistant and that you cannot tell who this call is for. Ask the caller to call or message that person directly. Do not take a message, because it would reach nobody. Never say or guess a name. Then say goodbye and end the call.",
};

/** What the person set for right now. `until` is a moment, or null until they change it. */
export type Status = { text: string; until: string | null };
export const MOST_STATUS = 200;
const LONGEST = 7 * 24 * 60; // minutes
const FIVE = 5 * 60_000; // Rounded up, so the AI never says "11:02".

/** Null when nothing is set, or when its time is over. */
export function activeStatus(input: unknown, now = new Date()): Status | null {
  const { text, until } = (input ?? {}) as Partial<Status>;
  if (typeof text !== "string" || !text.trim()) return null;
  if (until == null) return { text, until: null };
  return Date.parse(until) > now.getTime() ? { text, until } : null;
}

/** `minutes` is null for "until I change it". Undefined when it makes no sense. */
export function untilAfter(minutes: unknown, now = new Date()): string | null | undefined {
  if (minutes === null) return null;
  return typeof minutes === "number" && Number.isInteger(minutes) && minutes >= 5 && minutes <= LONGEST ? new Date(Math.ceil((now.getTime() + minutes * 60_000) / FIVE) * FIVE).toISOString() : undefined;
}

const inIndia = (time: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...options }).format(time);
/** "6:30 PM", or "6:30 PM on 27 December" when it is not today. */
export function untilWords(until: string, now = new Date()) {
  const then = new Date(until);
  const date = (time: Date) => inIndia(time, { day: "numeric", month: "long" });
  return `${inIndia(then, { hour: "numeric", minute: "2-digit", hour12: true }).toUpperCase()}${date(then) === date(now) ? "" : ` on ${date(then)}`}`;
}

/** The order for the AI. It comes before everything else the person wrote. */
export function rightNow(name: string, status?: Status | null, now = new Date()) {
  if (!status) return "";
  return `Right now, ${name} set this for callers: "${status.text}".${status.until ? ` It holds until ${untilWords(status.until, now)}.` : ""} In your first reply after the caller speaks, tell them all of this in one natural sentence, in their language${status.until ? ", with the time" : ""}. Leave no part out: if it says when to call or what to do, say that too. Then offer to take a message. Do not add a reason, a place or a time that is not written here. If something else written for you says ${name} is free now, this is the one that counts.`;
}

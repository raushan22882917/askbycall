import { readCall, type Call } from "./phone";
import type { Plan } from "./agents/types";

// The rules for real calls that the AI makes. No database or network here, so they can be tested.

export const FROM = 9, TO = 21; // Nobody is rung early in the morning or at night. Hours in India.
export const MOST_DAYS = 30;
const INDIA = 5.5 * 3_600_000;

/** Only Indian mobile numbers. So no emergency, paid or foreign number can ever be rung. */
export function mobileOf(phone: unknown) {
  const typed = typeof phone === "string" ? phone.trim() : "";
  const digits = typed.replace(/\D/g, "");
  const ten = digits.length === 10 && !typed.startsWith("+") ? digits : digits.length === 11 && digits[0] === "0" ? digits.slice(1) : digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : "";
  return /^[6-9]\d{9}$/.test(ten) ? `+91${ten}` : null;
}

const hourInIndia = (time: number) => new Date(time + INDIA).getUTCHours();
export const allowedHour = (time: number) => hourInIndia(time) >= FROM && hourInIndia(time) < TO;

/** When to ring. Nothing means now. */
export function readTime(at: unknown, now = Date.now()): { due: Date } | { problem: string } {
  const time = at == null || at === "" ? now : typeof at === "string" ? Date.parse(at) : NaN;
  if (Number.isNaN(time)) return { problem: "Choose the time again." };
  if (time < now - 2 * 60_000) return { problem: "This time has passed. Choose a later time." };
  if (time > now + MOST_DAYS * 86_400_000) return { problem: `Choose a time in the next ${MOST_DAYS} days.` };
  if (!allowedHour(time)) return { problem: "The AI calls people only from 9 AM to 9 PM. Choose another time." };
  return { due: new Date(Math.max(time, now)) };
}

const DOES = { book: "book or order what the purpose says", change: "change the booking the purpose is about", cancel: "cancel the booking the purpose is about" };
// Double braces would be read as Sarvam's own variables.
const plain = (words: string) => words.replace(/[{}]/g, " ").trim();
/** What the agent in Sarvam is told about this one call. Every field is always filled. */
export const variablesFor = (plan: Plan, name: string) => ({
  owner_name: plain(name), contact: plain(plan.contact), purpose: plain(plan.purpose),
  questions: plan.questions.map((question, i) => `${i + 1}. ${plain(question)}`).join("\n"),
  limits: plain(plan.limits) || "Any day, time or price written in the purpose.",
  share: plain(plan.share) || "Only the name.",
  allowed: plan.allowed.length ? `You may ${plan.allowed.map((action) => DOES[action]).join(", and ")}, only inside the limits.` : "You may only ask. You may not book, change or cancel anything.",
});

export type Outcome = { id: string; key: string; /** Null when nobody picked up. */ call: Call | null };
/** Reads what Sarvam sends after one call that we started. */
export function readOutcome(input: unknown): Outcome | null {
  if (!input || typeof input !== "object") return null;
  const { metadata, connectivity_status: reached } = input as { metadata?: unknown; connectivity_status?: unknown };
  const { call: id, key } = (metadata && typeof metadata === "object" ? metadata : {}) as { call?: unknown; key?: unknown };
  if (typeof id !== "string" || typeof key !== "string") return null;
  const call = reached === "busy" || reached === "no_answer" || reached === "failed" ? null : readCall(input);
  return { id, key, call };
}

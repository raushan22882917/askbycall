import type { Card } from "./card";

export type Line = { role: "assistant" | "user"; content: string };
export type Status = "done" | "not_sure" | "not_done";

/** What the language model reads from the transcript. It is an opinion: decide() has the last word. */
export type Reading = {
  final_reply: "clear_yes" | "clear_answer" | "unsure" | "refused" | "none";
  status: Status;
  answer: string;
  /** The number of the line that proves it, counted from 1. 0 if there is none. */
  proof_line: number;
  inside_limits: boolean;
  needs_time: boolean;
  agreed_date: string | null;
  agreed_time: string | null;
  limit_date: string | null;
  limit_from: string | null;
  limit_to: string | null;
  when: string | null;
  price: string | null;
  next_step: string | null;
};

export type Result = {
  status: Status;
  answer: string;
  /** Why a "done" from the model was not accepted. */
  why: string | null;
  proof: { line: string; asked: string | null } | null;
  when: string | null;
  price: string | null;
  next_step: string | null;
};

export const plain = (text: string) => text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
// Words that make an answer unsure, in Hindi, Hinglish and English.
export const UNSURE = /(^| )(शायद|शायद से|हो सकता है|पक्का नहीं|कन्फर्म नहीं|पता नहीं|देखते हैं|देखना पड़ेगा|देखना होगा|पूछकर बता|पूछ कर बता|shayad|shaayad|ho sakta hai|pakka nahi|confirm nahi|pata nahi|dekhte hain|dekhna padega|dekhna hoga|maybe|perhaps|probably|might|not sure|not certain|not confirmed|let me check|will check)/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Takes the proof from the transcript itself, and only from the other person's lines. */
export function findProof(lines: Line[], number: number) {
  const line = lines[number - 1];
  if (line?.role !== "user" || !plain(line.content)) return null;
  const asked = lines.slice(0, number - 1).findLast((before) => before.role === "assistant");
  return { line: line.content, asked: asked?.content ?? null };
}

/** Digits of every Indian script count. Their blocks are 128 letters apart. */
export const numbers = (text: string) => (text.replace(/[\u0966-\u0d6f]/g, (letter) => (/\p{Nd}/u.test(letter) ? String((letter.charCodeAt(0) - 0x966) % 0x80) : letter)).match(/\d+/g) ?? []).map(Number);

/** True if the summary has a number that is not in the call, the plan or the agreed time, such as a wrong date. */
export function inventsNumber(reading: Reading, lines: Line[], card: Card) {
  const [hour, minute] = TIME.test(reading.agreed_time ?? "") ? numbers(reading.agreed_time!) : [];
  const known = new Set([...numbers([card.place, card.goal, card.questions, card.limits, ...lines.map((line) => line.content)].join(" ")), hour, hour % 12 || 12, minute]);
  return numbers([reading.answer, reading.when, reading.price, reading.next_step].join(" ")).some((number) => number !== 0 && !known.has(number));
}

function timeProblem(r: Reading) {
  if (r.needs_time && !(r.agreed_time && TIME.test(r.agreed_time))) return "No clear time was agreed.";
  // Day and month only: the model sometimes gets the year wrong, and nobody says it on a call.
  if (r.limit_date && r.agreed_date && r.limit_date.slice(5) !== r.agreed_date.slice(5)) return "The day is outside your limits.";
  if (r.agreed_time && ((r.limit_from && r.agreed_time < r.limit_from) || (r.limit_to && r.agreed_time > r.limit_to))) return "The time is outside your limits.";
  return null;
}

function doubt(lines: Line[], reading: Reading, proof: Result["proof"], card: Card) {
  if (!proof) return "No words from the other person prove it.";
  if (reading.final_reply !== "clear_yes" && reading.final_reply !== "clear_answer") return "The other person was not sure.";
  const last = lines.findLast((line) => line.role === "user");
  if (UNSURE.test(plain(proof.line)) || (last && UNSURE.test(plain(last.content)))) return "The other person was not sure.";
  return timeProblem(reading) ?? (card.limits && !reading.inside_limits ? "The answer may be outside your limits." : inventsNumber(reading, lines, card) ? "The summary has a number that was not said. Trust the words of the call." : null);
}

/** "Done" needs all of it: a clear reply, a line said by the other person, and an answer inside the limits. */
export function decide(lines: Line[], reading: Reading, card: Card): Result {
  const proof = findProof(lines, reading.proof_line);
  const { answer, when, price, next_step } = reading;
  const why = reading.status === "done" ? doubt(lines, reading, proof, card) : null;
  const status = why ? "not_sure" : reading.status;
  return { status, answer, why, proof: status === "not_done" ? null : proof, when, price, next_step };
}

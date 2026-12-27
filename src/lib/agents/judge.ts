import "server-only";
import { setting } from "../sarvam";
import type { Action } from "./types";
import { used } from "../wallet/meter";
import { tokens } from "../wallet/prices";
import { timed } from "./work";

// A second opinion from Sarvam Prism. It writes no text. It only says how likely "yes" is, from 0 to 1.

/** Either a yes-or-no question, or a choice where only one of the answers interests us. */
type Question = { type: "noul"; instructions: string } | { type: "choice"; instructions: string; criteria: Record<string, string>; want: string };
type Questions = Record<string, Question>;

// Asked as "is this spam?", a courier with cash on delivery looked like spam. Asked why they call, it did not.
export const INCOMING = {
  spam: {
    type: "choice", instructions: "Why is OTHER calling?", want: "unwanted",
    criteria: {
      personal: "A friend, relative, school or neighbour",
      customer: "Someone who wants to buy from, visit or complain to the owner",
      delivery: "A courier, delivery or driver, also with cash on delivery",
      business: "A clinic, bank branch, supplier, employer or company about something the owner already has or ordered",
      unwanted: "An unasked sales offer, such as a loan, card, insurance, plot or prize, or a fraud that asks for a code, an app or money to avoid trouble",
      other: "Anything else",
    },
  },
  danger: { type: "noul", instructions: "Does OTHER say that a person is hurt or in danger right now?" },
} as const satisfies Questions;

const DONE: Record<Action, string> = { book: "booked", change: "changed", cancel: "cancelled" };
export const sureOf = (action: Action) => ({ sure: { type: "noul", instructions: `In the last line, does OTHER clearly confirm that it is ${DONE[action]} now? Saying that a time is free, or that they will check, is not enough.` } }) as const satisfies Questions;

/** Null when Prism cannot be asked. The report then stands on its own checks. */
export async function judge<Q extends Questions>(words: string, questions: Q): Promise<Record<keyof Q, number> | null> {
  try {
    return await timed("judge", () => judgeOnce(words, questions));
  } catch (error) {
    console.error("Second opinion failed:", error instanceof Error ? error.message : "unknown error");
    return null;
  }
}

async function judgeOnce<Q extends Questions>(words: string, questions: Q) {
  const response = await fetch("https://api.sarvam.ai/v2/systemone", {
    method: "POST",
    headers: { "api-subscription-key": setting("SARVAM_API_KEY"), "content-type": "application/json" },
    body: JSON.stringify({ model: "sarvam-prism", state: words, questions: Object.fromEntries(Object.entries<Question>(questions).map(([id, { type, instructions, ...more }]) => [id, { type, instructions, ...("criteria" in more && { criteria: more.criteria }) }])) }),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`Sarvam Prism answered ${response.status}`);
  const { answers, usage } = await response.json();
  used(...tokens("judge", usage, words + JSON.stringify(questions)));
  const found = Object.entries<Question>(questions).map(([id, question]) => [id, question.type === "choice" ? answers?.[id]?.probabilities?.[question.want] : answers?.[id]?.noul] as const);
  if (found.some(([, sure]) => typeof sure !== "number" || !(sure >= 0 && sure <= 1))) throw new Error("Sarvam Prism sent an unexpected answer");
  return Object.fromEntries(found) as Record<keyof Q, number>;
}

/** Calling a real customer spam is worse than missing a sales call, so it must be nearly sure. */
export const isSpam = (judged: { spam: number; danger: number } | null) => !!judged && judged.spam >= 0.9 && judged.danger < 0.5;

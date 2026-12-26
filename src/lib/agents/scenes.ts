import { ask, calendar, maybe, text } from "../sarvam";
import { rightYears } from "./check";
import { LANGUAGES, type AiVoice } from "./language";
import type { Plan } from "./types";

// Calls to watch on the demo page. A second AI plays the other person. Nothing it says is written here, so every call is a new one.

type Scene = { request: string; plan: (tomorrow: string) => Omit<Plan, "phone" | "when" | "share"> & { reason: string }; plays: string };

export const SCENES = {
  clinic: {
    request: "Book a check-up at Rao Clinic tomorrow after 5 PM, and ask the fee",
    plan: (tomorrow) => ({ contact: "Rao Clinic", purpose: `Asha wants to book a check-up on ${tomorrow}, after 5 PM`, questions: ["Which time is available tomorrow after 5 PM?", "How much is the fee?"], language: "en", limits: `Only ${tomorrow}, after 5 PM`, allowed: ["book"], reason: "Check-up" }),
    plays: "You are the receptionist of Rao Clinic. You speak English. Tomorrow 5 PM is full. First you offer 3 PM. If that is not possible for them, 6 PM tomorrow is available. The fee is 500 rupees. When the caller asks you to book, you book it and say clearly that it is booked, with the time.",
  },
  shop: {
    request: "Gupta Store se pucho 5 kg atta hai kya, aur kitne ka hai",
    plan: () => ({ contact: "Gupta Store", purpose: "Asha wants to know if 5 kg atta is in stock and what it costs", questions: ["Is 5 kg atta in stock?", "How much does it cost?", "Until what time is the shop open today?"], language: "hi", limits: "", allowed: [], reason: "Buying atta" }),
    plays: "You run Gupta Store, a small grocery shop. You speak everyday Hindi, in Devanagari. The 5 kg bag of flour is in stock and costs 260 rupees. In Hindi flour is आटा, so you say: 5 किलो आटा. The shop is open until 9 at night.",
  },
  repair: {
    request: "City Mobile se pucho mera phone repair hua ya nahi",
    plan: () => ({ contact: "City Mobile", purpose: "Asha wants to know if the phone given for repair is ready", questions: ["Is the phone repaired?", "When can it be collected?", "How much does the repair cost?"], language: "hi", limits: "", allowed: [], reason: "Phone repair" }),
    plays: "You run City Mobile, a phone repair shop. You speak everyday Hindi, in Devanagari. The phone is not ready, because the new screen came late. It will be ready on Monday at 4 in the afternoon. The repair costs 1800 rupees.",
  },
} as const satisfies Record<string, Scene>;

export type SceneName = keyof typeof SCENES;
export const isScene = (value: unknown): value is SceneName => typeof value === "string" && Object.hasOwn(SCENES, value);

/** The plan of a scene, for today. */
export function scenePlan(scene: SceneName, today: string, name: string): Plan {
  const { reason, ...plan } = (SCENES[scene] as Scene).plan(calendar(today).split("\n")[1].split(": ")[1]);
  return { ...plan, phone: "", when: "", share: `Name: ${name}. Reason: ${reason}` };
}

/** Not the same kind of voice as the AI, so the two sides are easy to tell apart. */
export const otherVoice = (ai?: AiVoice) => (ai === "male" ? "simran_enhi_customer" : "shubh_hi_customer");
/** The visitor's own call. A second AI knows only the plan, so its part is made up. */
export const OWN = "own";
type Part = { limit: string; outside: string | null; offer: string; facts: string[] };

/** Writes the part of the other person, as exact as the ones above. A second AI without a script agrees to everything, or to nothing. */
export async function writePart({ contact, purpose, questions, limits, language, allowed }: Plan, today: string): Promise<string> {
  const limited = !!limits && allowed.includes("book");
  const part = await ask<Part>(
    "other_side",
    { limit: text, outside: maybe, offer: text, facts: { type: "array", items: text, minItems: 1, maxItems: 6 } },
    ["offer"],
    `An AI assistant calls "${contact}" in India. This is only a test, so make up what the person there knows. Simple, ordinary and believable, in English.
Calendar:
${calendar(today)}

- limit: ${limited ? "the hours the caller can accept, such as \"from 5 PM on\" or \"until 11 AM\"" : "empty"}.
- outside: ${limited ? 'one exact time, with AM or PM, on the same day that the caller can NOT accept, two or three hours away from those hours. For "after 5 PM" it is "3 PM". For "before 11 AM" it is "2 PM". For "in the morning" it is "4 PM". For "after 8 PM" it is "5:30 PM". For a limit on the day only, it is a time on the next day' : "null"}.
- offer: what is really possible, in one short sentence with one exact day and time${limited ? ", inside every limit" : " if it fits"}.
- facts: the answer to every question, each one short sentence with an exact day, time or price in rupees where it fits. They agree with the offer.${allowed.length ? ` It can be done in this phone call, so nobody has to come or write.` : ""}
Say days as people do, such as "tomorrow" or "Monday". Never write a phone number, a code, an address or a person's name.`,
    `Purpose: ${purpose}\nQuestions:\n${questions.map((question, i) => `${i + 1}. ${question}`).join("\n")}\nLimits: ${limits || "none"}`,
  );
  const first = limited ? part.outside?.trim() : "";
  const whole = `You are the person who answers the phone at "${contact}". You speak only everyday ${LANGUAGES[language].name}. ${part.facts.join(" ")} ${first ? `When they ask what is possible, first you offer only ${first}. If the caller says that this does not suit them, then: ${part.offer}` : part.offer} ${allowed.length ? "Only when the caller asks you to do it, you do it, and say clearly that it is done, with the day and time." : ""} You do not know anything else.`;
  return rightYears(whole, "", today);
}

export const playing = (part: string) =>
  `Play a person on a phone call. ${part} An AI assistant is talking to you. Say only your next line: one short spoken sentence, or two at most, never both sides and no notes. Answer only what was asked. When everything is said and right, agree and say goodbye.`;

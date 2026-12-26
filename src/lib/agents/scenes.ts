import { calendar } from "../sarvam";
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

/** A man's voice, so the two sides are easy to tell apart. */
export const OTHER_VOICE = "shubh_hi_customer";
export const playing = (scene: SceneName) =>
  `Play a person on a phone call. ${SCENES[scene].plays} An AI assistant is talking to you. Say only your next line: one short spoken sentence, or two at most, never both sides and no notes. Answer only what was asked. When everything is said and right, agree and say goodbye.`;

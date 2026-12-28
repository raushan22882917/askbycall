import type { Handling, Status } from "./handling";
import type { AiVoice, Language } from "./language";

export type Kind = "incoming" | "outgoing";
/** `english` is only for our checks. `translation` is for the person who reads the call. */
export type Said = { speaker: "ai" | "person"; content: string; language: Language; cut?: boolean; english?: string; translation?: string | null };

/** `reader` is the language the person reads their reports in. */
export type IncomingContext = { name: string; note: string; language: Language; reader: Language; handling?: Handling | null; knowledge?: string; wishes?: string; status?: Status | null; from?: string | null; joined?: boolean; voice?: AiVoice };
export type OutgoingContext = { name: string; plan: Plan; reader: Language; voice?: AiVoice };

/** What changes something for the person. Asking questions is always allowed. Paying never is. */
export const ACTIONS = ["book", "change", "cancel"] as const;
export type Action = (typeof ACTIONS)[number];

export type Plan = {
  contact: string; phone: string; purpose: string; questions: string[]; language: Language;
  when: string; limits: string; share: string; allowed: Action[];
};

export type Reminder = { content: string; due_on: string | null };

export type IncomingReport = {
  kind: "incoming"; summary: string; caller_name: string | null; caller_phone: string | null; organization: string | null; reason: string | null;
  message: string | null; when: string | null; amount: string | null; commitment: string | null; urgency: "normal" | "soon" | "urgent";
  follow_up_date: string | null; actions: string[]; check: string[];
  /** A second reader was nearly sure that this was an unwanted sales or scam call. */
  spam?: boolean;
};

export type OutgoingReport = {
  kind: "outgoing"; status: "done" | "partly" | "not_done" | "no_answer"; summary: string;
  answers: { question: string; answer: string | null; words: string | null }[];
  availability: string | null; when: string | null; price: string | null; extra: string | null;
  /** The other person's words that prove a booking, change or cancellation. Null means nothing was changed. */
  agreed: { action: Action; words: string; /** How sure a second reader is, from 0 to 100. */ sure?: number } | null;
  /** They did it although the person had not allowed it. */
  unasked?: { action: Action; words: string };
  next: string | null; follow_up_date: string | null; needs_you: string | null; check: string[];
};
export type Report = IncomingReport | OutgoingReport;

/** One assistant. Everything that makes it different from the other is here. The engine is shared. */
export type Agent<C, R extends Report> = {
  /** Used for languages without a voice of their own. */
  voice: string;
  language: (context: C) => Language;
  greeting: (context: C, language: Language) => string;
  instructions: (context: C, today: string) => string;
  /** Seconds after which it asks nothing new, and after which it says goodbye. */
  pace?: { closing: number; last: number };
  /** What it must still do before it may say goodbye, or null. */
  unfinished?: (context: C, lines: Said[]) => string | null;
  /** Text the assistant may take numbers from, besides the call itself. */
  known: (context: C) => string;
  /** The report when the other person never spoke. */
  nobody: (context: C) => R;
  report: (context: C, said: Said[], today: string) => Promise<{ report: R; reminders: Reminder[]; keepWords: boolean }>;
};

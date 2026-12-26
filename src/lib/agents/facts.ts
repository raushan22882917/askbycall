import { secretIn } from "./guard";

// The parts of the knowledge base that need no database or network, so they can be tested.

export const CATEGORIES = ["profile", "schedule", "calls", "people", "answers", "safety"] as const;
export const SOURCES = ["voice", "text", "document"] as const;
export const PERMISSIONS = ["public", "trusted", "private", "ask"] as const;
export type Category = (typeof CATEGORIES)[number];
export type Permission = (typeof PERMISSIONS)[number];
export type Fact = { id: string; category: Category; content: string; source: (typeof SOURCES)[number]; permission: Permission; verification: "pending" | "verified" | "rejected"; updated_at: string };

export const MOST_FACT = 500; // letters
export const MOST_FACTS = 100;
export const MOST_TOLD = 6000; // letters the AI can hold in one call

const PRIVATE = /\b(hospital|medical|medicine|disease|doctor|salary|income|address|live[sd]? (at|in|near)|house|flat no|school|location|birth|rehta|rehti|rahta|rahti|aadhaar|pan card|passport|emergency)\b|अस्पताल|दवा|बीमारी|वेतन|पता|घर|रहता|रहती|लोकेशन/iu;

/** What we suggest. The person decides, and nothing is used before they approve it. */
export function suggest(category: Category, content: string): Permission {
  if (category === "people" || category === "safety" || PRIVATE.test(content)) return "private";
  return category === "schedule" ? "trusted" : "public";
}

export const cleanFact = (value: unknown) => (typeof value === "string" ? value.replace(/[<>{}\s]+/g, " ").trim() : "");

const numbers = (text: string) => (text.normalize("NFKC").replace(/\p{Nd}/gu, (digit) => String([...digit][0].codePointAt(0)! - zeroOf(digit.codePointAt(0)!))).match(/\d+/g) ?? []).map(Number);
/** The first digit of the same script: Hindi ५ is five after ०. */
const zeroOf = (code: number) => { let zero = code; while (/\p{Nd}/u.test(String.fromCodePoint(zero - 1)) && code - zero < 9) zero--; return zero; };

/** Keeps only what can be true: a known category, not empty, no code or password, and no number that the person did not give. */
export function trueFacts(found: { category: string; content: string }[], text: string) {
  const known = new Set(numbers(text));
  const kept = found.flatMap(({ category, content }) => {
    const fact = cleanFact(content).slice(0, MOST_FACT);
    const fine = CATEGORIES.includes(category as Category) && fact && !secretIn(fact) && numbers(fact).every((number) => known.has(number));
    return fine ? [{ category: category as Category, content: fact }] : [];
  });
  // The same words in two categories become one note, with the stricter suggestion. Otherwise the looser copy would tell what the other one hides.
  const strict = (fact: (typeof kept)[number]) => ["public", "trusted", "private"].indexOf(suggest(fact.category, fact.content));
  const same = (text: string) => text.toLowerCase().replace(/[\p{P}\s]+/gu, " ").trim();
  const once = new Map<string, (typeof kept)[number]>();
  for (const fact of kept) {
    const other = once.get(same(fact.content));
    if (!other || strict(fact) > strict(other)) once.set(same(fact.content), fact);
  }
  return { kept: [...once.values()], left_out: kept.length < found.length };
}

type Told = Pick<Fact, "category" | "content" | "permission" | "verification">;
/**
 * What the AI may know in this call. "Ask first" and "private" never reach it, so it cannot let them slip:
 * it says that it does not know, and takes the question as a message.
 */
export function toldTo(facts: Told[], trusted: boolean) {
  const open = facts.filter(({ verification, permission }) => verification === "verified" && (permission === "public" || (trusted && permission === "trusted")));
  const lines = (orders: boolean) => open.filter(({ category }) => (category === "calls") === orders).map(({ content }) => content).join("\n");
  return { knowledge: lines(false), wishes: lines(true) };
}

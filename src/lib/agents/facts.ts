import { joined, LONGEST_ANSWER, PRIVATE, type Box } from "./form";
import { secretIn } from "./guard";

// The parts of the knowledge base that need no database or network, so they can be tested.

export const CATEGORIES = ["profile", "schedule", "calls", "people", "answers", "safety"] as const;
export const SOURCES = ["voice", "text", "document"] as const;
export const PERMISSIONS = ["public", "trusted", "private", "ask"] as const;
export type Category = (typeof CATEGORIES)[number];
export type Permission = (typeof PERMISSIONS)[number];
export type Fact = { id: string; category: Category; content: string; source: (typeof SOURCES)[number]; permission: Permission; verification: "pending" | "verified" | "rejected"; /** The box of the form it was written in. */ field?: string | null; updated_at: string };

export const MOST_FACT = 500; // letters
export const MOST_FACTS = 100;
export const MOST_TOLD = 6000; // letters the AI can hold in one call

/** What we suggest. The person decides, and nothing is used before they approve it. */
export function suggest(category: Category, content: string): Permission {
  if (category === "people" || category === "safety" || PRIVATE.test(content)) return "private";
  return category === "schedule" ? "trusted" : "public";
}

export const cleanFact = (value: unknown) => (typeof value === "string" ? value.replace(/[<>{}\s]+/g, " ").trim() : "");

const numbers = (text: string) => (text.normalize("NFKC").replace(/\p{Nd}/gu, (digit) => String([...digit][0].codePointAt(0)! - zeroOf(digit.codePointAt(0)!))).match(/\d+/g) ?? []).map(Number);
/** The first digit of the same script: Hindi ५ is five after ०. */
const zeroOf = (code: number) => { let zero = code; while (/\p{Nd}/u.test(String.fromCodePoint(zero - 1)) && code - zero < 9) zero--; return zero; };

const wordsIn = (text: string) => text.toLowerCase().normalize("NFC").match(/[\p{L}\p{M}]+/gu) ?? [];
/** Small words that may be added when one sentence is split in two. */
const SMALL = new Set("i my me we our us am is are was the a an and or to at on in of for from it he she they मैं मेरा मेरी मेरे मुझे हम हमारा हमारी हमारे हूँ हूं है हैं और का की के को से में पर".split(" "));
/** The sorter once made up a name and an office. A note may only use the words of the person, also in another form: call and calls. */
function ownWords(fact: string, given: string[]) {
  return wordsIn(fact).every((word) => SMALL.has(word) || given.some((mine) => mine === word || (Math.min(mine.length, word.length) > 2 && (mine.startsWith(word) || word.startsWith(mine)))));
}

/** Keeps only what can be true: a known category, not empty, no code or password, and no word or number that the person did not give. */
export function trueFacts(found: { category: string; content: string }[], text: string) {
  const known = new Set(numbers(text)), given = [...new Set(wordsIn(text))];
  const kept = found.flatMap(({ category, content }) => {
    const fact = cleanFact(content).slice(0, MOST_FACT);
    const fine = CATEGORIES.includes(category as Category) && fact && !secretIn(fact) && ownWords(fact, given) && numbers(fact).every((number) => known.has(number));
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

/** What may go into the boxes: only words and numbers of the person, each fact once, no code or password. A fact without a box counts as left out. */
export function intoBoxes(found: { box: string; answer: string }[], boxes: Box[], text: string) {
  const filled: Record<string, string> = {}, seen = new Set<string>();
  let left_out = false;
  for (const { box: key, answer } of found) {
    const box = boxes.find((one) => one.key === key), [fact] = trueFacts([{ category: box?.category ?? "answers", content: answer.replace(/[\s.,;।]+$/u, "") }], text).kept;
    const same = fact?.content.toLowerCase().replace(/[\p{P}\s]+/gu, " ").trim();
    if (!box || !fact || fact.content.length > LONGEST_ANSWER) { left_out = true; continue; }
    if (seen.has(same)) continue;
    seen.add(same);
    const both = joined(filled[key] ?? "", fact.content);
    if (both === filled[key] && !both.toLowerCase().includes(fact.content.toLowerCase())) left_out = true;
    filled[key] = both;
  }
  return { filled, left_out };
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

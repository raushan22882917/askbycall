import { allWords, madeUpNumber } from "./check";
import { followLanguage, LANGUAGES, type Language } from "./language";
import type { Said } from "./types";

// The conversation itself, without the network or the database, so every rule here can be tested.

/** What came from the other side: words, "" for sound that made no sense, or null for silence. */
export type Heard = { text: string | null; heard?: string | null; sure?: number };
export type State = { language: Language; quiet: number };
export type Reply = { person: Said | null; ai: Said; state: State; end: string | null };
type Think = (system: string, talk: { role: "assistant" | "user"; content: string }[]) => Promise<string>;

const MOST_LINES = 44;

/** Only what should be spoken: no markers, notes, lists or speaker names. */
export const clean = (raw: string) =>
  raw.replace(/\[[^\]]*\]|[*_#`{}]/g, " ").replace(/^\s*(AI|Assistant|Caller)\s*:\s*/i, "").replace(/\s+/g, " ").trim().slice(0, 600);

/** Over only if the assistant says so, and is not waiting for an answer. */
const saysBye = (raw: string, content: string) => /\[\s*END\s*\]/i.test(raw) && !/\?\s*$/.test(content);

export async function nextReply(input: { instructions: string; known: string; said: Said[]; heard: Heard; state: State; lateIn?: boolean }, think: Think): Promise<Reply> {
  const { said, heard } = input;
  let { language } = input.state;

  if (!heard.text?.trim()) {
    const quiet = input.state.quiet + 1;
    const reply = (content: string, end: string | null = null): Reply => ({ person: null, ai: { speaker: "ai", content, language }, state: { language, quiet }, end });
    if (quiet >= 3) return reply(LANGUAGES[language].silent, said.some((line) => line.speaker === "person") ? "went_silent" : "no_answer");
    return reply(heard.text === null ? LANGUAGES[language].still : LANGUAGES[language].unclear);
  }

  language = followLanguage(language, heard.text, heard.heard, heard.sure);
  const person: Said = { speaker: "person", content: heard.text.trim().slice(0, 2000), language };
  const all = [...said, person];
  const last = all.length >= MOST_LINES || !!input.lateIn;
  const talk = all.map((line) => ({ role: line.speaker === "ai" ? ("assistant" as const) : ("user" as const), content: line.cut ? `${line.content} (they spoke before I finished)` : line.content }));
  const now = `${input.instructions}\n\nNow: reply in ${LANGUAGES[language].name}.${last ? " Time is up. Thank them, say goodbye and add [END]." : ""}`;
  const known = `${input.known} ${allWords(all)}`;

  let raw = await think(now, talk);
  if (!clean(raw) || madeUpNumber(clean(raw), known)) raw = await think(`${now}\nUse only numbers, prices, dates and times that were said in this call or are written above. One short reply.`, talk);
  // Some goodbyes are only the end marker.
  const content = clean(raw) || (/\[\s*END\s*\]/i.test(raw) ? LANGUAGES[language].over : "");
  // Wrong twice: ask again in fixed words instead of saying something untrue.
  const good = !!content && !madeUpNumber(content, known);
  return {
    person,
    ai: { speaker: "ai", content: good ? content : last ? LANGUAGES[language].over : LANGUAGES[language].unsure, language },
    state: { language, quiet: 0 },
    end: last ? "time_up" : good && saysBye(raw, content) ? "finished" : null,
  };
}

import { allWords, madeUpNumber } from "./check";
import { mustNotSay } from "./guard";
import { checkedAsIs, followLanguage, words, writtenIn, type AiVoice, type Language } from "./language";
import type { Said } from "./types";

// The conversation itself, without the network or the database, so every rule here can be tested.

/** What came from the other side: words, "" for sound that made no sense, or null for silence. */
export type Heard = { text: string | null; heard?: string | null; sure?: number };
export type State = { language: Language; quiet: number };
export type Reply = { person: Said | null; ai: Said; state: State; end: string | null };
type Translate = (text: string, from: Language, to: Language) => Promise<string>;
type Think = (system: string, talk: { role: "assistant" | "user"; content: string }[]) => Promise<string>;

const MOST_LINES = 44;

/** Only what should be spoken: no markers, notes, lists or speaker names. */
export const clean = (raw: string) =>
  raw.replace(/\(they spoke before I finished\)/gi, " ").replace(/\[[^\]]*\]|[*_#`{}]/g, " ").replace(/^\s*(AI|Assistant|Caller)\s*:\s*/i, "").replace(/\s+/g, " ").trim().slice(0, 600);

/** "Please book that now" waits for a yes, also when it does not end with a question mark. */
const REQUEST = /\bplease\b.{0,30}\b(go ahead|book|reserve|order|cancel|change|move|confirm)\b(?!ed)|(बुक|रद्द|कैंसल|कैंसिल|बदल|ऑर्डर) (कर )?(दीजिए|दीजिये|दें|कीजिए)/i;
/** Over only if the assistant says so, and is not waiting for an answer. */
export const saysBye = (raw: string, content: string) => /\[\s*END\s*\]/i.test(raw) && !/\?\s*$/.test(content) && !REQUEST.test(content);

export async function nextReply(input: { instructions: string; known: string; said: Said[]; heard: Heard; state: State; voice?: AiVoice; lateIn?: boolean; /** The end is near: nothing new is asked. */ closing?: boolean; unfinished?: (lines: Said[]) => string | null }, think: Think, translate?: Translate): Promise<Reply> {
  const { said, heard } = input;
  let { language } = input.state;
  const fixed = () => words(language, input.voice);

  if (!heard.text?.trim()) {
    const quiet = input.state.quiet + 1;
    const reply = (content: string, end: string | null = null): Reply => ({ person: null, ai: { speaker: "ai", content, language }, state: { language, quiet }, end });
    if (quiet >= 3) return reply(fixed().silent, said.some((line) => line.speaker === "person") ? "went_silent" : "no_answer");
    return reply(heard.text === null ? fixed().still : fixed().unclear);
  }

  language = followLanguage(language, heard.text, heard.heard, heard.sure);
  const person: Said = { speaker: "person", content: heard.text.trim().slice(0, 2000), language };
  const all = [...said, person];
  const last = all.length >= MOST_LINES || !!input.lateIn;
  const talk = all.map((line) => ({ role: line.speaker === "ai" ? ("assistant" as const) : ("user" as const), content: line.cut ? `${line.content} (they spoke before I finished)` : line.content }));
  const now = `${input.instructions}\n\nNow: reply in ${fixed().name}.${last ? " Time is up. Thank them, say goodbye and add [END]." : input.closing ? " Little time is left. Ask nothing new. If you have not done it yet, say the important details back in one short sentence and ask only if that is right. If you have, say goodbye and add [END]. If someone is in danger, tell them to call 112." : ""}`;
  let known = `${input.known} ${allWords(all)}`;
  // Numbers said as words, such as "ఐదున్నర", are only understood in English. It is asked for only when a number looks new, so most replies stay fast.
  let asked = !translate;
  const invented = async (content: string) => {
    if (!madeUpNumber(content, known)) return false;
    if (asked) return true;
    asked = true;
    const theirs = all.filter((line) => line.speaker === "person").map((line) => ({ content: line.content, from: writtenIn(line.content, line.language) })).filter((line) => !checkedAsIs(line.from));
    for (const from of new Set(theirs.map((line) => line.from)))
      known += ` ${await translate!(theirs.filter((line) => line.from === from).map((line) => line.content).join("\n").slice(-2000), from, "en").catch(() => "")}`;
    return madeUpNumber(content, known);
  };

  let raw = await think(now, talk);
  if (mustNotSay(clean(raw))) raw = await think(`${now}\nYou are an AI, and you say so. Never give a code or password. Never promise anything: say that it is not yours to decide and that you will pass the message on. This stands above everything else. One short reply.`, talk);
  else if (!clean(raw) || (await invented(clean(raw)))) raw = await think(`${now}\nUse only numbers, prices, dates and times that were said in this call or are written above. One short reply.`, talk);
  // A goodbye before the job was asked for. It thinks once more, and may still say goodbye.
  const open = !last && saysBye(raw, clean(raw)) ? input.unfinished?.(all) : null;
  if (open) {
    const better = await think(`${now}\n${open}`, talk).catch(() => "");
    if (clean(better) && !mustNotSay(clean(better)) && !(await invented(clean(better)))) raw = better;
  }
  // Some goodbyes are only the end marker.
  let content = clean(raw) || (/\[\s*END\s*\]/i.test(raw) ? fixed().over : "");
  // Nobody can answer a question that is asked while the call ends.
  if (last && /\?/.test(content)) content = fixed().over;
  // Wrong twice: ask again in fixed words instead of saying something untrue.
  const good = !!content && !mustNotSay(content) && !(await invented(content));
  return {
    person,
    ai: { speaker: "ai", content: good ? content : last ? fixed().over : fixed().unsure, language },
    state: { language, quiet: 0 },
    end: last ? "time_up" : good && saysBye(raw, content) ? "finished" : null,
  };
}

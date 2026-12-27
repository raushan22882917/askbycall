import "server-only";
import { setting } from "../sarvam";
import { checkedAsIs, LANGUAGES, writtenIn, type Language } from "./language";
import type { Said } from "./types";
import { used } from "../wallet/meter";
import { timed } from "./work";

// Sarvam Translate. People read a call in their own language, and our checks read it in English.

const MOST = 2000; // letters Sarvam takes at once

export const translate = async (text: string, from: Language, to: Language): Promise<string> => (from === to || !text.trim() ? text : timed("translate", () => translateOnce(text, from, to)));

async function translateOnce(text: string, from: Language, to: Language) {
  const send = () => fetch("https://api.sarvam.ai/translate", {
    method: "POST",
    headers: { "api-subscription-key": setting("SARVAM_API_KEY"), "content-type": "application/json" },
    body: JSON.stringify({ input: text.slice(0, MOST), source_language_code: LANGUAGES[from].speech, target_language_code: LANGUAGES[to].speech, model: "sarvam-translate:v1", numerals_format: "international" }),
    signal: AbortSignal.timeout(12_000),
  });
  let response = await send();
  if (response.status === 429 || response.status >= 500) {
    await new Promise((done) => setTimeout(done, 1500));
    response = await send();
  }
  if (!response.ok) throw new Error(`Sarvam Translate answered ${response.status}`);
  used("translate", Math.min(text.length, MOST));
  return String((await response.json()).translated_text ?? "").trim();
}

type Translate = typeof translate;

/** Many lines in few requests, because Sarvam allows 60 a minute for the whole app. Each line stays on its own row. */
export async function translateLines(lines: string[], from: Language, to: Language, send: Translate = translate): Promise<string[]> {
  const rows = lines.map((line) => line.replace(/\s+/g, " ").trim());
  const groups: string[][] = [];
  for (const row of rows) {
    const last = groups.at(-1);
    if (last && last.join("\n").length + row.length < MOST) last.push(row);
    else groups.push([row]);
  }
  const done: string[] = [];
  for (const group of groups) {
    const back = (await send(group.join("\n"), from, to)).split("\n").map((row) => row.trim()).filter(Boolean);
    // If rows were joined or split, nobody knows which is which, so they are sent one by one.
    if (back.length === group.length) done.push(...back);
    else for (const row of group) done.push(await send(row, from, to));
  }
  return done;
}

/** Adds the English our checks need, and the reader's language for lines they may not understand. */
export async function withMeaning(lines: Said[], reader: Language, send: Translate = translate): Promise<Said[]> {
  const done = lines.map((line) => ({ ...line }));
  const from = new Map<Language, Said[]>();
  for (const line of done) {
    const language = writtenIn(line.content, line.language);
    from.set(language, [...(from.get(language) ?? []), line]);
  }
  for (const [language, group] of from) {
    const into = (to: Language) => translateLines(group.map((line) => line.content), language, to, send);
    // Without the English, numbers, days and a "do not write this down" would be missed, so a failure here stops the report. It can be asked for again.
    const english = checkedAsIs(language) ? null : await into("en");
    const theirs = language === reader ? null : reader === "en" && english ? english : await into(reader).catch(() => null);
    group.forEach((line, i) => Object.assign(line, english && { english: english[i] }, theirs && { translation: theirs[i] }));
  }
  return done;
}

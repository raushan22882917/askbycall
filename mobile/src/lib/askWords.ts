import type { Language } from "./assistant";
import words from "./askWords.json";
import { ASK, type Box } from "./form";

/** The words around the questions. The app speaks English. */
export const askUi = words.ui;
type Row = string[]; // The question, why it is asked, what to say, an example.
const all = words.ask as Partial<Record<Language, Record<string, Row>>>;

/** A question of the AI in the person's main language. English questions come from the form, which the server knows too. */
export function askWords(language: Language, box: Box) {
  const row = all[language]?.[box.key];
  return row ? { ask: row[0], why: row[1], tell: row[2], example: row[3] } : { ...ASK[box.key], example: box.example };
}

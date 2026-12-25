import { writtenIn } from "./agents/language";
import type { Said } from "./agents/types";

// The parts of real phone calls that need no database or network, so they can be tested.

/** PHONE_LINES looks like "a=+91…,b=+91…". The names go into Sarvam's agents, the numbers stay on the server. */
export function readLines(setting = "") {
  return new Map(setting.split(",").flatMap((part) => {
    const [, name, number] = /^\s*([a-z0-9]{1,12})\s*=\s*(\+\d{8,15})\s*$/.exec(part) ?? [];
    return name ? [[name, number] as const] : [];
  }));
}

export type Call = { interaction: string; from: string | null; to: string; started: Date; ended: Date; lines: Said[] };

const PHONE = /^\+\d{6,15}$/;
const text = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");

/** Reads Sarvam's report of one call. Null when it is not one. */
export function readCall(input: unknown, now = new Date()): Call | null {
  if (!input || typeof input !== "object") return null;
  const sent = input as Record<string, unknown>;
  const [interaction, to, from] = [text(sent.interaction_id), text(sent.agent_phone_number), text(sent.user_phone_number)];
  if (!interaction || interaction.length > 200 || !PHONE.test(to)) return null;
  const date = (value: unknown) => {
    const read = new Date(text(value) || NaN);
    return Number.isNaN(read.getTime()) ? null : read;
  };
  const ended = date(sent.end_datetime) ?? now;
  const seconds = Number(sent.duration);
  const started = date(sent.start_datetime) ?? new Date(ended.getTime() - (seconds > 0 && seconds < 7200 ? seconds * 1000 : 0));
  const turns = Array.isArray(sent.interaction_transcript) ? sent.interaction_transcript.slice(0, 300) : [];
  let language: Said["language"] = "hi";
  const lines = turns.flatMap((turn): Said[] => {
    if (!turn || typeof turn !== "object") return [];
    const { role, en_text, indic_text } = turn as Record<string, unknown>;
    // The words as they were spoken. The English is only Sarvam's translation of them.
    const content = (text(indic_text) || text(en_text)).slice(0, 2000);
    if (!content || (role !== "agent" && role !== "user")) return [];
    language = writtenIn(content, language);
    return [{ speaker: role === "agent" ? "ai" : "person", content, language }];
  });
  return { interaction, from: PHONE.test(from) ? from : null, to, started, ended: ended < started ? started : ended, lines };
}

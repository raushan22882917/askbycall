import "server-only";
import { BACKUP, setting } from "../sarvam";
import { maybeMisheard, spoken, words, writtenIn, type AiVoice, type Language } from "./language";
import { used } from "../wallet/meter";
import { tokens } from "../wallet/prices";
import { timed } from "./work";

// Sarvam's three separate services: ears, thoughts and voice.
const RATE = 16_000;
const key = () => ({ "api-subscription-key": setting("SARVAM_API_KEY") });

const secondsOf = (sound: Buffer) => sound.length / (RATE * 2);

/** Raw 16-bit sound needs a short header before it is a wav file. */
function wav(sound: Buffer) {
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + sound.length, 4);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36);
  head.writeUInt32LE(sound.length, 40);
  return Buffer.concat([head, sound]);
}

/** Speech to text. It also finds the language. The sound is not kept. A short answer in a surprising language is heard again in the language of the call. */
export async function listen(sound: Buffer, now?: Language) {
  const first = await hear(sound, "unknown");
  return now && maybeMisheard(now, first.text, first.heard) ? hear(sound, words(now).speech).then((again) => (again.text ? again : first), () => first) : first;
}

const hear = (sound: Buffer, language: string) => timed("ears", () => hearOnce(sound, language));
async function hearOnce(sound: Buffer, language: string) {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(wav(sound))], { type: "audio/wav" }), "speech.wav");
  form.append("model", "saaras:v4");
  form.append("mode", "transcribe");
  form.append("language_code", language);
  const response = await fetch("https://api.sarvam.ai/speech-to-text", { method: "POST", headers: key(), body: form, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`Sarvam speech to text answered ${response.status}`);
  used("ears", secondsOf(sound));
  const { transcript, language_code, language_probability } = await response.json();
  return { text: String(transcript ?? "").trim(), heard: language_code as string | null, sure: (language_probability as number | null) ?? 1 };
}

const TIDY = "Keep the language the person spoke. Leave out filler words and false starts. When the person corrects themselves, keep only the last version. Never add a name, day, time or price that was not said.";

/** A spoken request as the person meant to type it, without the ums and the corrections. The sound is not kept. */
export async function dictate(sound: Buffer) {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(wav(sound))], { type: "audio/wav" }), "speech.wav");
  form.append("style", JSON.stringify({ rules: TIDY }));
  const response = await fetch("https://api.sarvam.ai/v2/dictate", { method: "POST", headers: key(), body: form, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`Sarvam Dictate answered ${response.status}`);
  used("dictate", secondsOf(sound));
  const { text, transcript } = await response.json();
  return String(text || transcript || "").trim();
}

/** Text to speech. Returns raw 16 kHz sound, which is what the app plays. `who` is what the person chose for their AI. `always` keeps the voice, also when the language has one of its own. */
export const speak = (text: string, voice: string, now: Language, who?: AiVoice, always = false) => timed("voice", () => speakOnce(text, voice, now, who, always));
async function speakOnce(text: string, voice: string, now: Language, who: AiVoice | undefined, always: boolean) {
  const { speech, voice: own } = words(writtenIn(text, now), who);
  const response = await fetch("https://api.sarvam.ai/text-to-speech", {
    method: "POST",
    headers: { ...key(), "content-type": "application/json" },
    body: JSON.stringify({ text: spoken(text, speech), language_code: speech, model: "bulbul:v4-flash", speaker: always ? voice : own ?? voice, speech_sample_rate: RATE }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Sarvam text to speech answered ${response.status}`);
  used("voice", text.length);
  const file = Buffer.from((await response.json()).audios[0], "base64");
  return file.subarray(file.indexOf("data") + 8);
}

export type Talk = { role: "assistant" | "user"; content: string }[];

/** The model Sarvam made for live talk. It is fast, but only good for plain sentences, so plans and reports use 105B itself. */
export async function think(system: string, talk: Talk) {
  // Someone is waiting on the line. One more try, then the backup model from Token Factory answers. A dropped connection counts as busy.
  const first = () => timed("talk", () => reply("sarvam-105b-conversations", system, talk));
  return first().catch(async (error) => {
    if (error instanceof Refusal) throw error;
    await new Promise((done) => setTimeout(done, 1000));
    return first().catch((again) => { if (again instanceof Refusal) throw again; return timed("backup", () => reply(BACKUP, system, talk)); });
  });
}

/** Sarvam does not take this question, so asking again does not help. */
class Refusal extends Error {}

async function reply(model: string, system: string, talk: Talk) {
  const response = await fetch("https://api.sarvam.ai/v2/chat/completions", {
    method: "POST",
    headers: { ...key(), "content-type": "application/json" },
    body: JSON.stringify({ model, temperature: 0.2, max_tokens: 200, messages: [{ role: "system", content: system }, ...talk] }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new (response.status === 429 || response.status >= 500 ? Error : Refusal)(`Sarvam chat answered ${response.status}`);
  const { choices, usage } = await response.json();
  const answer = String(choices[0].message.content ?? "");
  used(...tokens(model === BACKUP ? "backup" : "talk", usage, system + JSON.stringify(talk), answer));
  return answer;
}

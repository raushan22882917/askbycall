/** To add a language: add it here, with its fixed sentences. Speech and prompts read the rest from this list. */
export const LANGUAGES = {
  hi: {
    name: "Hindi, in Devanagari", speech: "hi-IN",
    still: "हेलो, क्या आप मुझे सुन पा रहे हैं?",
    silent: "मुझे आपकी आवाज़ नहीं आ रही है। मैं कॉल रखती हूँ। धन्यवाद।",
    unclear: "माफ़ कीजिए, आवाज़ साफ़ नहीं आई। क्या आप दोबारा कहेंगे?",
    unsure: "माफ़ कीजिए, मैं ठीक से समझ नहीं पाई। क्या आप एक बार फिर बता देंगे?",
    over: "अब मुझे कॉल रखनी होगी। समय देने के लिए धन्यवाद।",
  },
  en: {
    name: "English", speech: "en-IN",
    still: "Hello, can you hear me?",
    silent: "I cannot hear you, so I will end the call now. Thank you.",
    unclear: "Sorry, that was not clear. Could you say it again?",
    unsure: "Sorry, I did not quite get that. Could you tell me once more?",
    over: "I have to end the call now. Thank you for your time.",
  },
} as const;

export type Language = keyof typeof LANGUAGES;
export const isLanguage = (value: unknown): value is Language => typeof value === "string" && Object.hasOwn(LANGUAGES, value);

/** The language a text is written in, so it is spoken with the right sounds. Hindi often has English words in it. */
export function writtenIn(text: string): Language {
  const hindi = text.match(/[\u0900-\u097f]/g)?.length ?? 0;
  const english = text.match(/[a-z]/gi)?.length ?? 0;
  return hindi > english * 0.3 ? "hi" : "en";
}

/** Follows the other person's language. One short word, like "ok" or "haan", is not enough to change it. */
export function followLanguage(now: Language, said: string, heard?: string | null, sure = 1): Language {
  const next = heard ? (Object.keys(LANGUAGES) as Language[]).find((key) => LANGUAGES[key].speech === heard) : writtenIn(said);
  return next && next !== now && sure >= 0.6 && said.trim().split(/\s+/).length >= 3 ? next : now;
}

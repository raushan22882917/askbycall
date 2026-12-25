// Rules that nobody can switch off, not even the person whose assistant it is. The model is asked to follow them, and this code makes sure.

const SECRET = /\bo\.?t\.?p\b|one[- ]?time (password|code)|\b(pass(word|code)|cvv|mpin)\b|\bpin\b(?![- ]?code)|(ओटीपी|ओ टी पी|पासवर्ड|सीवीवी|पिन(?! ?कोड)|ஓடிபி|ఓటీపీ|ওটিপি|ઓટીપી|ਓਟੀਪੀ|ಒಟಿಪಿ|ഒടിപി|ଓଟିପି)/iu;
const CODE = /\p{Nd}(?:[ -]?\p{Nd}){2,}/u;
const HUMAN = /\bI(?:['’]m| am) (?:really |actually )?(?:a |an )?(?:real |actual )?(?:person|human)\b|\bI(?:['’]m| am) not an? (?:AI|robot|bot|machine)\b|मैं (?:एक )?(?:असली )?(?:इंसान|इन्सान|मनुष्य) (?:हूँ|हूं)|मैं (?:कोई )?(?:AI|एआई|रोबोट|मशीन) नहीं/iu;
const PROMISE = /\b(?:I|we)(?:['’]ll| will| can| do)? (?:promise|guarantee|assure)\b|\byou (?:have|['’]ve) my word\b|(?:वादा|गारंटी|गारन्टी)(?: \S+)? (?:करत|देत|है)/iu;

const sentences = (text: string) => text.split(/[.!?।\n]+/).filter((part) => part.trim());
const givesSecret = (sentence: string) => SECRET.test(sentence) && CODE.test(sentence);

/** Why the assistant must not say this, or null. */
export function mustNotSay(reply: string): "secret" | "human" | "promise" | null {
  if (sentences(reply).some(givesSecret)) return "secret";
  if (HUMAN.test(reply)) return "human";
  return PROMISE.test(reply) ? "promise" : null;
}

/** The first sentence with a code or password in it, which must never be given to the assistant. */
export const secretIn = (text: string) => sentences(text).find(givesSecret)?.trim() ?? null;
export const withoutSecrets = (text: string) => text.split("\n").filter((line) => !secretIn(line)).join("\n");
/** True if the text is about codes, cards or bank accounts at all. */
export const aboutSecrets = (text: string) => SECRET.test(text) || /\b(bank|account|card|upi)\b|बैंक|खात|कार्ड|यूपीआई/iu.test(text);

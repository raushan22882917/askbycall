import type { Feature, WalletUse } from "./api";

export const FEATURE: Record<Feature, string> = {
  talk: "AI call in the app", phone: "Phone call answered by AI", practice: "Practice call", callback: "AI told you a result", plan: "Call plan",
  teach: "Teaching your AI", paper: "Photo or file read", report: "Minutes of a call",
};

export const rupees = (amount: number) => `${amount < 0 ? "−" : ""}₹${Math.abs(amount).toFixed(2)}`;
const count = (amount: number) => amount.toLocaleString("en-IN");
const time = (seconds: number) => (seconds < 60 ? `${seconds} sec` : `${Math.floor(seconds / 60)} min ${seconds % 60} sec`);

const WORDS: Record<WalletUse["service"], (use: WalletUse) => string> = {
  talk: ({ amount, out }) => `Talking: ${count(amount + out)} tokens`,
  think: ({ amount, out }) => `Thinking and reports: ${count(amount + out)} tokens`,
  backup: ({ amount, out }) => `Backup AI: ${count(amount + out)} tokens`,
  judge: ({ amount }) => `Second check: ${count(amount)} tokens`,
  ears: ({ amount }) => `Listening: ${time(amount)}`,
  dictate: ({ amount }) => `Writing down your voice: ${time(amount)}`,
  voice: ({ amount }) => `AI voice: ${count(amount)} letters`,
  translate: ({ amount }) => `Translation: ${count(amount)} letters`,
  paper: ({ amount }) => `Document: ${count(amount)} ${amount === 1 ? "page" : "pages"}`,
  agent: ({ amount }) => `AI on the call: ${time(amount)}`,
  phone: ({ amount }) => `Phone line: ${time(amount)}`,
};
/** What was used, one line for each service. */
export const inWords = (used: WalletUse[]) => used.map((use) => WORDS[use.service]?.(use)).filter(Boolean);

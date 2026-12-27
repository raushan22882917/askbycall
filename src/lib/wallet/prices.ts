// What each use costs. No database or network here, so it can be tested.
// Money is in millionths of a rupee: 105B then costs whole numbers for each token.

export const RUPEE = 1_000_000;

/** Tokens in, tokens from memory, tokens out. */
type Tokens = readonly [number, number, number];
/**
 * Sarvam's "pay as you go" prices without GST, read on 27 December 2026 from docs.sarvam.ai (pricing) and sarvam.ai/products/voice-agents/pricing.
 * The 105B price is an introductory one until the end of 2026, so check this list again in January 2027.
 */
export const PRICES = {
  talk: [10, 0.25, 25] as Tokens, // Sarvam 105B for live talk
  think: [10, 0.25, 25] as Tokens, // Sarvam 105B
  backup: [35, 10, 90] as Tokens, // Gemma 4 in Token Factory
  judge: [4, 4, 0] as Tokens, // Prism
  ears: (0.49 * RUPEE) / 60, // Saaras, each second
  dictate: (0.5 * RUPEE) / 60, // Dictate, each second
  voice: (2 * RUPEE) / 1000, // Bulbul v4 Flash, each letter
  translate: (2 * RUPEE) / 1000, // Translate, each letter
  paper: 0.5 * RUPEE, // Document AI, each page
  agent: 3.5 * RUPEE, // Voice Agents, each started minute
  phone: 0.2 * RUPEE, // The phone line, each started half minute
} as const;

export type Service = keyof typeof PRICES;
export const SERVICES = Object.keys(PRICES) as Service[];
/** One request: the service, then how much. For models: tokens in, of those from memory, and tokens out. For a call: its seconds. */
export type Used = [service: Service, amount: number, cached?: number, out?: number];

const whole = (value: unknown) => (typeof value === "number" && value > 0 && Number.isFinite(value) ? value : 0);

/** What Sarvam charges us for one request. */
export function costOf([service, amount, cached, out]: Used): number {
  const price = PRICES[service];
  if (typeof price !== "number") {
    const known = Math.min(whole(cached), whole(amount));
    return Math.round((whole(amount) - known) * price[0] + known * price[1] + whole(out) * price[2]);
  }
  const units = service === "agent" ? Math.ceil(whole(amount) / 60) : service === "phone" ? Math.ceil(whole(amount) / 30) : whole(amount);
  return Math.round(units * price);
}
export const costOfAll = (used: Used[]) => used.reduce((sum, one) => sum + costOf(one), 0);

/** The person's price. `times` is how many times Sarvam's price they pay. It must cover GST, the payment fee and the server. */
export const priceOf = (cost: number, times: number) => Math.ceil(cost * times);

/** How much of each service, for the list the person sees. */
export function totals(used: unknown): { service: Service; amount: number; out: number }[] {
  const all = (Array.isArray(used) ? used : []) as Used[];
  return SERVICES.flatMap((service) => {
    const mine = all.filter(([name]) => name === service);
    return mine.length ? [{ service, amount: Math.round(mine.reduce((sum, one) => sum + whole(one[1]), 0)), out: mine.reduce((sum, one) => sum + whole(one[3]), 0) }] : [];
  });
}

/** What Sarvam says it counted. Without numbers it is guessed from the letters, never left out. */
export function tokens(service: "talk" | "think" | "backup" | "judge", usage: unknown, asked: string, answered = ""): Used {
  const { prompt_tokens, input_tokens, completion_tokens, prompt_tokens_details } = (usage ?? {}) as Record<string, unknown>;
  const amount = whole(prompt_tokens) || whole(input_tokens);
  if (!amount) return [service, Math.ceil(asked.length / 3), 0, Math.ceil(answered.length / 3)];
  return [service, amount, whole((prompt_tokens_details as { cached_tokens?: unknown } | undefined)?.cached_tokens), whole(completion_tokens)];
}

export const FEATURES = ["talk", "phone", "practice", "callback", "plan", "teach", "paper", "report"] as const;
export type Feature = (typeof FEATURES)[number];

/** Which part of the app a request belongs to. Null when it uses no AI. */
export function featureOf(method: string, [area, , action]: string[]): Feature | null {
  if (method !== "POST") return null;
  switch (area) {
    case "sessions": return action === "minutes" ? "report" : action === "reminders" ? null : "talk";
    case "watch": return "talk";
    case "tasks": return action === "cancel" ? null : action === "run" || action === "watch" ? "talk" : action ? null : "plan";
    case "callbacks": return action === "close" ? null : "callback";
    case "voice-note": case "form-fill": case "form": case "knowledge": case "settings": return "teach";
    default: return null;
  }
}
/** A call that has started may always be finished, and settings can always be changed, also with an empty wallet. */
export const goesOn = ([area, , action]: string[]) => area === "settings" || (area === "sessions" && !!action && action !== "minutes") || (area === "callbacks" && action !== "start");

export const PACKS = [50, 100, 200, 500];
export const LEAST = 10, MOST = 5000; // rupees
/** Whole rupees only. */
export const cleanRupees = (value: unknown) => (typeof value === "number" && Number.isInteger(value) && value >= LEAST && value <= MOST ? value : null);

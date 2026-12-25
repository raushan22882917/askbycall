export type SimCall = { number: string | null; at: number };
type Answered = { id: string; kind: string; started_at: string; phone?: string | null };

const key = (phone: string | null | undefined) => { const digits = (phone ?? "").replace(/\D/g, ""); return digits.length >= 8 ? digits.slice(-10) : null; };

export function readCalls(json: string): SimCall[] {
  try {
    const found: unknown = JSON.parse(json);
    return Array.isArray(found) ? found.filter((call) => typeof call?.at === "number").map(({ number, at }) => ({ number: typeof number === "string" ? number : null, at })) : [];
  } catch {
    return [];
  }
}

/** The AI's own call from the same number, that began while the phone was ringing or soon after. */
export const takenByAi = <T extends Answered>(call: SimCall, sessions: T[]): T | undefined =>
  sessions.find((row) => {
    const after = Date.parse(row.started_at) - call.at;
    return row.kind === "incoming" && !!key(call.number) && key(row.phone) === key(call.number) && after > -30_000 && after < 120_000;
  });

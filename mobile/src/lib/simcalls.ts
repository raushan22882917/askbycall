export type SimCall = { number: string | null; at: number; sent?: boolean };
type Answered = { id: string; kind: string; started_at: string; phone?: string | null };

const key = (phone: string | null | undefined) => { const digits = (phone ?? "").replace(/\D/g, ""); return digits.length >= 8 ? digits.slice(-10) : null; };

export function readCalls(json: string): SimCall[] {
  try {
    const found: unknown = JSON.parse(json);
    return Array.isArray(found) ? found.filter((call) => typeof call?.at === "number").map(({ number, at, sent }) => ({ number: typeof number === "string" ? number : null, at, ...(sent === true && { sent }) })) : [];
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

/** When the busy message ends, as the phone needs it: 0 for free, -1 for no end. */
export const busyEnd = (status: { until: string | null } | null | undefined) => (!status ? 0 : status.until ? Date.parse(status.until) || 0 : -1);

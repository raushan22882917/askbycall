import { cleanPhone } from "./phone-login";

// One phone number for many people. This reads what is known about a call to it. Whose call it is, is never guessed.

/** What Sarvam sends when a call to the shared number starts. Any part can be missing. */
export type SharedCall = { id: string | null; /** The last ten digits. */ caller: string | null; /** The phone that passed the call on to us, if the phone company says it. */ forwardedFrom: string | null };

/** The last ten digits, because phones and phone companies write the same number as 0…, 91… or +91…. Null when it is hidden. */
export function callerDigits(value: unknown) {
  const digits = typeof value === "string" && /^[+\d\s()-]{10,24}$/.test(value.trim()) ? value.replace(/\D/g, "") : "";
  return digits.length >= 10 && digits.length <= 15 ? digits.slice(-10) : null;
}

export function readSharedCall(input: unknown): SharedCall {
  const sent = (input ?? {}) as Record<string, unknown>;
  const id = typeof sent.call === "string" ? sent.call.trim() : "";
  return { id: id && id.length <= 200 && !/[{}]/.test(id) ? id : null, caller: callerDigits(sent.caller), forwardedFrom: cleanPhone(sent.forwarded_from) };
}

/** One person, or nobody. When the same caller is ringing two people at once, nobody can say whose call it is. */
export const onlyOne = <T extends { id: string }>(found: T[]): T | null => (new Set(found.map(({ id }) => id)).size === 1 ? found[0] : null);

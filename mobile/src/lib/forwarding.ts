/**
 * The phone company sends calls to another number when they are declined, missed, or the phone is off.
 * These are the standard codes for that. The person switches it on or off, and their phone sends the code.
 */
/** Switches it off, whatever the number was. */
export const STOP = "##004#";
export type Forwarding = { on: string; off: string };

export function forwardingCodes(number: string): Forwarding | null {
  const digits = number.replace(/\D/g, "");
  // Indian numbers only: 10 digits, alone or after 91 or 0. A wrong number here would send calls to a stranger.
  const own = /^(?:91|0)?([1-9]\d{9})$/.exec(digits)?.[1];
  return own ? { on: `**004*+91${own}#`, off: STOP } : null;
}

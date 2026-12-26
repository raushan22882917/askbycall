/**
 * The phone company sends calls to another number when they are declined, missed, or the phone is off.
 * These are the standard codes for that. The person sees the code in their phone app and presses call.
 */
export type Forwarding = { on: string; check: string; off: string };

export function forwardingCodes(number: string): Forwarding | null {
  const digits = number.replace(/\D/g, "");
  // Indian numbers only: 10 digits, alone or after 91 or 0. A wrong number here would send calls to a stranger.
  const own = /^(?:91|0)?([1-9]\d{9})$/.exec(digits)?.[1];
  return own ? { on: `**004*+91${own}#`, check: "*#61#", off: "##004#" } : null;
}

/** Without this change the phone app would drop everything after the # sign. */
export const dialLink = (code: string) => `tel:${encodeURIComponent(code)}`;

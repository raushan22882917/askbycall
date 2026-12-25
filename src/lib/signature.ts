import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const digest = (value: string) => createHash("sha256").update(value).digest();
export const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

/** True when Sarvam signed exactly this text in the last five minutes. */
export function signedBySarvam(secret: string, body: string, signature: string | null, timestamp: string | null, now = Date.now()) {
  if (!secret || !signature || !timestamp || !/^\d{9,11}$/.test(timestamp) || Math.abs(now / 1000 - Number(timestamp)) > 300) return false;
  return same(signature, `sha256=${createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex")}`);
}

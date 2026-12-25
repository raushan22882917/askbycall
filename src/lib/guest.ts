import "server-only";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { query } from "./db";
import { clientIp, tooMany } from "./limits";
import { hash, newToken, secure, type User } from "./session";

// Visitors of the demo page. They have no account: a cookie of its own keeps their talks apart for one day.

const COOKIE = secure ? "__Host-askbycall-demo" : "askbycall-demo";
const DAY = 24 * 60; // minutes
/** The assistant speaks for someone, so the demo has a made-up person. Nobody has to give their own name. */
export const DEMO_NAME = "Asha";

export async function currentGuest(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [guest] = await query<User>(
    "select u.id, u.email, u.first_name, u.language, false as google from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now() and u.guest",
    [hash(token)],
  );
  return guest ?? null;
}

export async function newGuest(): Promise<User> {
  // The address cannot receive mail and nobody can sign up with it.
  const [guest] = await query<User>("insert into users (first_name, email, language, guest) values ($1, $2, 'en', true) returning id, email, first_name, language, false as google", [DEMO_NAME, `${randomUUID()}@guest.invalid`]);
  (await cookies()).set(COOKIE, await newToken(guest.id, 1), { httpOnly: true, secure, sameSite: "strict", path: "/", maxAge: DAY * 60 });
  return guest;
}

/** What one network, and all visitors together, may use in a day. Sarvam's credits are shared by everybody. */
const LIMITS: Record<string, [mine: number, everyone: number]> = { guest: [20, 400], plan: [25, 300], voice: [25, 300], talk: [12, 100], turn: [360, 3000], report: [30, 250] };

/** Counted apart from the talks themselves, so deleting a talk does not give it back. */
export async function demoFull(what: keyof typeof LIMITS) {
  const [mine, everyone] = LIMITS[what];
  // Asked one after the other, so one network cannot use up everybody's share.
  return (await tooMany(`demo-${what}:${await clientIp()}`, mine, DAY)) || (await tooMany(`demo-${what}`, everyone, DAY));
}

export async function forgetGuests() {
  await query("delete from users where guest and created_at < now() - interval '1 day'");
  await query("delete from auth_attempts where at < now() - interval '1 day'");
}

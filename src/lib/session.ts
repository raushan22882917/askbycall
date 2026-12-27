import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { cache } from "react";
import { query } from "./db";

const DAYS = 30;
export const secure = process.env.NODE_ENV === "production";
export const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export type User = { id: string; /** Null for people who joined with their mobile number. */ email: string | null; phone: string | null; first_name: string; language: "hi" | "en"; google: boolean; /** Null until they choose. The AI then speaks as a woman. */ ai_voice: "female" | "male" | null; /** False until the setup after signing up is done in the app. */ set_up?: boolean; /** The SIM that people call. Nobody checked the number, so it never decides whose call it is. */ sim?: { phone: string; name: string } | null };

/** Makes a login token. The app keeps it on the phone. Only its hash is saved. */
export async function newToken(userId: string, days = DAYS) {
  const token = randomBytes(32).toString("base64url");
  await query("delete from sessions where expires_at < now()");
  await query("insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(days => $3))", [
    hash(token),
    userId,
    days,
  ]);
  return token;
}

/** The Android app sends its token in a header. The website has no login. */
export async function appToken() {
  return /^Bearer ([\w-]{43})$/.exec((await headers()).get("authorization") ?? "")?.[1];
}

export async function endSession() {
  const token = await appToken();
  if (token) await query("delete from sessions where token_hash = $1", [hash(token)]);
}

export const currentUser = cache(async (): Promise<User | null> => {
  const token = await appToken();
  if (!token) return null;
  const [user] = await query<User>(
    `select u.id, u.email, u.phone, u.first_name, u.language, u.ai_voice, u.google_id is not null as google, u.setup_at is not null as set_up,
            case when u.sim_phone is null then null else json_build_object('phone', u.sim_phone, 'name', coalesce(u.sim_name, '')) end as sim
       from sessions s join users u on u.id = s.user_id
      where s.token_hash = $1 and s.expires_at > now() and not u.guest`,
    [hash(token)],
  );
  return user ?? null;
});

/** For work that only a logged-in person can start. The routes check this first and answer politely. */
export async function requireUser() {
  const user = await currentUser();
  if (!user) throw new Error("Not logged in");
  return user;
}

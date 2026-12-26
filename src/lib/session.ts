import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { query } from "./db";

const DAYS = 30;
export const secure = process.env.NODE_ENV === "production";
const COOKIE = secure ? "__Host-askbycall" : "askbycall";
export const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export type User = { id: string; /** Null for people who joined with their mobile number. */ email: string | null; phone: string | null; first_name: string; language: "hi" | "en"; google: boolean; /** Null until they choose. The AI then speaks as a woman. */ ai_voice: "female" | "male" | null; /** False until the setup after signing up is done in the app. */ set_up?: boolean };

/** Makes a login token. The app keeps it itself, the website keeps it in a cookie. Only its hash is saved. */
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

export async function startSession(userId: string) {
  (await cookies()).set(COOKIE, await newToken(userId), { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: DAYS * 86_400 });
}

/** The Android app sends its token in a header. Browsers use the cookie. */
export async function appToken() {
  return /^Bearer ([\w-]{43})$/.exec((await headers()).get("authorization") ?? "")?.[1];
}

export async function endSession() {
  const fromApp = await appToken();
  if (fromApp) return void (await query("delete from sessions where token_hash = $1", [hash(fromApp)]));
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await query("delete from sessions where token_hash = $1", [hash(token)]);
  jar.set(COOKIE, "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 });
}

export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await appToken()) ?? (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [user] = await query<User>(
    `select u.id, u.email, u.phone, u.first_name, u.language, u.ai_voice, u.google_id is not null as google, u.setup_at is not null as set_up
       from sessions s join users u on u.id = s.user_id
      where s.token_hash = $1 and s.expires_at > now() and not u.guest`,
    [hash(token)],
  );
  return user ?? null;
});

/** Every private page and action calls this on the server. */
export async function requireUser() {
  return (await currentUser()) ?? redirect("/login");
}

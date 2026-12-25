import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { query } from "./db";

function hashed(value: string) {
  const secret = process.env.APP_SECRET;
  if (!secret || secret.length < 32) throw new Error("APP_SECRET is missing or too short");
  return createHmac("sha256", secret).update(value).digest("hex");
}

export async function clientIp() {
  // Our own web server adds the last address. Earlier ones can be made up by the sender.
  const forwarded = (await headers()).get("x-forwarded-for");
  return forwarded?.split(",").at(-1)?.trim() || "unknown";
}

export async function tooMany(name: string, limit: number, minutes: number) {
  const key = hashed(name);
  // Record first, then count, so requests sent at the same moment cannot all slip through.
  await query("insert into auth_attempts (key) values ($1)", [key]);
  const [row] = await query<{ count: number }>(
    "select count(*)::int as count from auth_attempts where key = $1 and at > now() - make_interval(mins => $2)",
    [key, minutes],
  );
  return row.count > limit;
}

export async function loginBlocked(email: string) {
  const ip = await clientIp();
  await query("delete from auth_attempts where at < now() - interval '1 day'");
  const results = await Promise.all([
    tooMany(`login:${email}:${ip}`, 8, 15),
    tooMany(`login-ip:${ip}`, 40, 15),
    tooMany(`login-email:${email}`, 60, 15),
  ]);
  return results.includes(true);
}

export async function loginSucceeded(email: string) {
  await query("delete from auth_attempts where key = $1", [hashed(`login:${email}:${await clientIp()}`)]);
}

export async function signupBlocked() {
  return tooMany(`signup:${await clientIp()}`, 20, 60);
}

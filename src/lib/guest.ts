import "server-only";
import { query } from "./db";

// The website had a demo without an account. Nobody new comes in, and the last visitors are still deleted after one day.

export async function forgetGuests() {
  await query("delete from users where guest and created_at < now() - interval '1 day'");
  await query("delete from auth_attempts where at < now() - interval '1 day'");
}

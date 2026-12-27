import "server-only";
import { createHmac } from "node:crypto";
import { withoutSecrets } from "./agents/guard";
import { joining, manner, NOBODY, rightNow, toFindOut } from "./agents/handling";
import { settingsFor } from "./agents/knowledge";
import { finishSession } from "./agents/sessions";
import { oneAtATime, query } from "./db";
import { readLines, type Call } from "./phone";
import { callerDigits, onlyOne, type SharedCall } from "./router";
import { hash, type User } from "./session";
import { used } from "./wallet/meter";
import { EMPTY, hasCredit, metered } from "./wallet/wallet";

// Connects real phone numbers to people. With SHARED_LINE everyone uses one number. Without it, each person has a number of their own.
// Each number has its own copy of the Sarvam agent, because Sarvam does not tell us at the start which number was dialled.

const lines = () => readLines(process.env.PHONE_LINES);
const LOCK = 7003;
/** The name of the line that everyone shares. Empty means there is none. */
const sharedLine = () => (lines().has(process.env.SHARED_LINE ?? "") ? process.env.SHARED_LINE! : null);

export type MyLine = { state: "none" | "asked" } | { state: "ready"; number: string; /** Everyone uses this number, so the person's phone must tell us which calls are theirs. */ shared?: true; /** The wallet has no credit, so the AI takes no calls. */ empty?: true };

export async function myLine(user: User): Promise<MyLine> {
  const shared = sharedLine();
  const empty = (await hasCredit(user)) ? {} : { empty: true as const };
  if (shared) return { state: "ready", number: lines().get(shared)!, shared: true, ...empty };
  const [row] = await query<{ line: string | null }>("select line from phone_lines where user_id = $1", [user.id]);
  const number = row?.line && lines().get(row.line);
  return number ? { state: "ready", number, ...empty } : { state: row ? "asked" : "none" };
}

/** Gives the person a free number at once. Only credit in the wallet is needed. If every number is taken, they wait and can ask again. */
export async function askForLine(user: User) {
  if (!(await hasCredit(user))) return EMPTY;
  if (sharedLine()) return null; // Everyone already has it.
  await oneAtATime(LOCK, async (run) => {
    await run("insert into phone_lines (user_id) values ($1) on conflict do nothing", [user.id]);
    const taken = new Set((await run<{ line: string }>("select line from phone_lines where line is not null")).map(({ line }) => line));
    const free = [...lines().keys()].find((name) => name !== sharedLine() && !taken.has(name));
    // A line that is no longer in the settings is replaced too.
    if (free) await run("update phone_lines set line = $2, given_at = now() where user_id = $1 and (line is null or not (line = any($3)))", [user.id, free, [...lines().keys()]]);
  });
  return null;
}
/** Gives the number back. From then on nobody's settings are used on it. */
export const leaveLine = (user: User) => query("delete from phone_lines where user_id = $1", [user.id]);

/** The person is about to add the AI to a call they are in. Only the next call within five minutes counts. */
export async function expectJoin(user: User) {
  const line = await myLine(user);
  if (line.state !== "ready") return { problem: "Connect a number first." };
  if (line.empty) return EMPTY;
  if (line.shared) {
    if (!user.phone) return { problem: "Add your mobile number to your account first. Then the AI knows that the call is yours." };
    await query("update users set join_until = now() + interval '5 minutes' where id = $1", [user.id]);
    return { number: line.number };
  }
  await query("update phone_lines set join_until = now() + interval '5 minutes' where user_id = $1", [user.id]);
  return { number: line.number };
}
const takeJoin = async (line: string) =>
  (await query("update phone_lines set joined_at = now(), join_until = null where line = $1 and join_until > now() returning 1", [line])).length > 0;

const USER = "u.id, u.email, u.phone, u.first_name, u.language, u.ai_voice, u.google_id is not null as google";
const findUser = (line: string) => query<User>(`select ${USER} from phone_lines l join users u on u.id = l.user_id where l.line = $1`, [line]);

// Double braces would be read as Sarvam's own variables.
const plain = (text: string) => withoutSecrets(text).replace(/[{}]/g, " ").trim();

/** What the agent needs before it says the first word. Every field is always filled, so a free number still answers politely. */
export async function settingsForCall(line: string) {
  if (!lines().has(line)) return null;
  if (line === sharedLine()) return NOBODY;
  const [user] = await findUser(line);
  if (user && !(await hasCredit(user))) return NOBODY;
  if (user && (await takeJoin(line))) return joinedBy(user);
  return answerFor(user);
}

/** Only a scrambled form of the caller's number is kept, and only for some minutes. */
const scrambled = (caller: string) => createHmac("sha256", process.env.LINE_KEY ?? "").update(caller).digest("hex");

/** A person's phone tells us who is ringing it right now. If that call is then forwarded to the shared number, we know whose it is. */
export async function noteRinging(key: string, number: unknown) {
  const [owner] = await query<{ user_id: string }>("select user_id from ring_keys where key_hash = $1", [hash(key)]);
  if (!owner) return false;
  await query("delete from ringing_calls where at < now() - interval '10 minutes'");
  const caller = callerDigits(number);
  if (!caller || !sharedLine()) return true;
  // Also when nobody calls again. Unref: this never keeps the server running.
  setTimeout(() => void query("delete from ringing_calls where at < now() - interval '10 minutes'").catch(() => {}), 11 * 60_000).unref();
  await query("insert into ringing_calls (user_id, caller) values ($1, $2)", [owner.user_id, scrambled(caller)]);
  return true;
}

/** Whose phone this caller was ringing a moment ago. Used once, so the caller's next call starts fresh. */
async function takeRinging(caller: string) {
  const found = await query<User>(`select ${USER} from ringing_calls r join users u on u.id = r.user_id where r.caller = $1 and r.at > now() - interval '90 seconds'`, [scrambled(caller)]);
  const user = onlyOne(found);
  if (user) await query("delete from ringing_calls where caller = $1 and user_id = $2", [scrambled(caller), user.id]);
  return user;
}

async function whoseCall({ caller, forwardedFrom }: SharedCall): Promise<{ user: User; joined: boolean } | null> {
  if (forwardedFrom) {
    const [user] = await query<User>(`select ${USER} from users u where u.phone = $1 and not u.guest`, [forwardedFrom]);
    if (user) return { user, joined: false };
  }
  if (!caller) return null;
  const ringing = await takeRinging(caller);
  if (ringing) return { user: ringing, joined: false };
  if (forwardedFrom) return null; // Not a call that a person made to add their AI.
  // A caller's number alone proves nothing. It counts only for a person who said a moment ago that they are adding the AI to their own call.
  const [user] = await query<User>(`update users u set join_until = null where u.phone = $1 and u.join_until > now() and not u.guest returning ${USER}`, [`+91${caller}`]);
  return user ? { user, joined: true } : null;
}

type Known = User & { joined: boolean };
/** The report at the end does not say whose call it was, so it was written down at the start. */
async function knownCall(call: { id: string | null; caller: string | null }, at = new Date(), seconds = 30) {
  if (call.id) {
    const [known] = await query<Known>(`select ${USER}, s.joined from shared_calls s join users u on u.id = s.user_id where s.interaction_id = $1`, [call.id]);
    if (known) return known;
  }
  if (!call.caller) return null;
  return onlyOne(await query<Known>(
    `select ${USER}, s.joined from shared_calls s join users u on u.id = s.user_id
      where s.caller = $1 and ($2::text is null or s.interaction_id is null) and abs(extract(epoch from s.started_at - $3::timestamptz)) < $4 order by s.started_at desc`,
    [scrambled(call.caller), call.id, at, seconds],
  ));
}

/** The same for the shared number. */
export async function settingsForSharedCall(line: string, call: SharedCall) {
  // Not shared yet, so the number belongs to one person. Sarvam can then send the same request before and after sharing is switched on.
  if (line !== sharedLine()) return settingsForCall(line);
  // Sarvam may ask twice for one call. The first answer stays, so a call can never move to another person.
  const known = await knownCall(call);
  if (known) return known.joined ? joinedBy(known) : answerFor(known, call.caller);
  let owner = await whoseCall(call);
  // A declined call can be here before the phone's own message, so wait a moment for it.
  for (let i = 0; !owner && call.caller && i < 4; i++) {
    await new Promise((done) => setTimeout(done, 700));
    owner = await whoseCall(call);
  }
  if (!owner || !(await hasCredit(owner.user))) return NOBODY;
  await query("delete from shared_calls where started_at < now() - interval '7 days'");
  await query("insert into shared_calls (interaction_id, caller, user_id, joined) values ($1, $2, $3, $4) on conflict (interaction_id) do nothing", [call.id, call.caller && scrambled(call.caller), owner.user.id, owner.joined]);
  return owner.joined ? joinedBy(owner.user) : answerFor(owner.user, call.caller);
}

const joinedBy = (user: User) => ({ owner_name: plain(user.first_name), ...joining(plain(user.first_name)) });

async function answerFor(user?: User, caller?: string | null) {
  const settings = user && (await settingsFor(user, caller));
  const owner = user ? plain(user.first_name) : "the person you called";
  // It is given twice, as a fact and as an order, so the AI on the phone also says it without being asked.
  const now = plain(rightNow(owner, settings?.status));
  return {
    owner_name: owner,
    manner: manner(settings?.handling),
    find_out: toFindOut(owner, settings?.handling),
    knowledge: plain([now, settings?.note, settings?.knowledge].filter(Boolean).join("\n")) || "Nothing is written here. Say that you do not know, and take a message.",
    wishes: plain([now, settings?.wishes].filter(Boolean).join("\n")) || "None.",
  };
}

/** Saves one finished call for the person whose number it was. The report is written afterwards. */
export async function saveCall(call: Call) {
  const line = [...lines()].find(([, number]) => number === call.to)?.[0];
  const shared = line && line === sharedLine() ? await knownCall({ id: call.interaction, caller: callerDigits(call.from) }, call.started, 120) : null;
  const [user] = shared ? [shared] : line && line !== sharedLine() ? await findUser(line) : [];
  // Without credit the AI knew nothing on this call and took no message, so there is nothing to save or charge. This call itself is charged below.
  if (!user || !(await hasCredit(user))) return null;
  const context = { name: user.first_name, reader: user.language, ...(await settingsFor(user, call.from)), from: call.from };
  // In a joined call the number is the person's own, so it must not become a caller or a lead.
  const [joined] = shared ? [shared.joined || null] : await query("select 1 from phone_lines where user_id = $1 and joined_at between $2::timestamptz - interval '2 minutes' and $2::timestamptz + interval '2 minutes'", [user.id, call.started]);
  if (joined) Object.assign(context, { from: null, joined: true });
  const id = await oneAtATime(LOCK, async (run) => {
    const [session] = await run<{ id: string }>(
      `insert into call_sessions (user_id, kind, context, language, started_at, ended_at, end_reason, interaction_id)
       values ($1, 'incoming', $2, $3, $4, $5, 'person_ended', $6) on conflict (interaction_id) do nothing returning id`,
      [user.id, context, call.lines.at(-1)?.language ?? context.language, call.started, call.ended, call.interaction],
    );
    if (!session) return null;
    for (const [i, said] of call.lines.entries())
      await run("insert into call_transcripts (session_id, no, speaker, content, language) values ($1, $2, $3, $4, $5)", [session.id, i + 1, said.speaker, said.content, said.language]);
    return session.id;
  });
  const seconds = (call.ended.getTime() - call.started.getTime()) / 1000;
  return id ? () => metered(user, "phone", id, () => {
    used("agent", seconds);
    used("phone", seconds);
    return finishSession(user, id);
  }) : null;
}

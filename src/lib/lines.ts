import "server-only";
import { withoutSecrets } from "./agents/guard";
import { joining, manner, rightNow, toFindOut } from "./agents/handling";
import { finishSession, getSettings } from "./agents/sessions";
import { oneAtATime, query } from "./db";
import { readLines, type Call } from "./phone";
import type { User } from "./session";

// Connects real phone numbers to people. Each number has its own copy of the Sarvam agent, because Sarvam does not tell us at the start which number was dialled.

const lines = () => readLines(process.env.PHONE_LINES);
const LOCK = 7003;

export type MyLine = { state: "none" | "asked" } | { state: "ready"; number: string };

export async function myLine(user: User): Promise<MyLine> {
  const [row] = await query<{ line: string | null }>("select line from phone_lines where user_id = $1", [user.id]);
  const number = row?.line && lines().get(row.line);
  return number ? { state: "ready", number } : { state: row ? "asked" : "none" };
}

export const askForLine = (user: User) => query("insert into phone_lines (user_id) values ($1) on conflict do nothing", [user.id]);
/** Gives the number back. From then on nobody's settings are used on it. */
export const leaveLine = (user: User) => query("delete from phone_lines where user_id = $1", [user.id]);

/** The person is about to add the AI to a call they are in. Only the next call within five minutes counts. */
export async function expectJoin(user: User) {
  const line = await myLine(user);
  if (line.state !== "ready") return { problem: "Connect a number first." };
  await query("update phone_lines set join_until = now() + interval '5 minutes' where user_id = $1", [user.id]);
  return { number: line.number };
}
const takeJoin = async (line: string) =>
  (await query("update phone_lines set joined_at = now(), join_until = null where line = $1 and join_until > now() returning 1", [line])).length > 0;

const findUser = (line: string) =>
  query<User>("select u.id, u.email, u.first_name, u.language, u.ai_voice, u.google_id is not null as google from phone_lines l join users u on u.id = l.user_id where l.line = $1", [line]);

// Double braces would be read as Sarvam's own variables.
const plain = (text: string) => withoutSecrets(text).replace(/[{}]/g, " ").trim();

/** What the agent needs before it says the first word. Every field is always filled, so a free number still answers politely. */
export async function settingsForCall(line: string) {
  if (!lines().has(line)) return null;
  const [user] = await findUser(line);
  const settings = user && (await getSettings(user));
  const owner = user ? plain(user.first_name) : "the person you called";
  if (user && (await takeJoin(line))) return { owner_name: owner, ...joining(owner) };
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
  const [user] = line ? await findUser(line) : [];
  if (!user) return null;
  const context = { name: user.first_name, reader: user.language, ...(await getSettings(user)), from: call.from };
  // In a joined call the number is the person's own, so it must not become a caller or a lead.
  const [joined] = await query("select 1 from phone_lines where user_id = $1 and joined_at between $2::timestamptz - interval '2 minutes' and $2::timestamptz + interval '2 minutes'", [user.id, call.started]);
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
  return id ? () => finishSession(user, id) : null;
}

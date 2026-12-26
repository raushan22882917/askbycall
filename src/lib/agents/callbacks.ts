import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { oneAtATime, query } from "../db";
import type { User } from "../session";
import { todayInIndia } from "../validate";
import { instructions, knownFacts, opening, readAnswer, type About, type Answer } from "./callback";
import { nextReply } from "./engine";
import { addTask, heardIn, LOCK, log, overLimit, voiced } from "./sessions";
import type { Language } from "./language";
import { think } from "./speech";
import { translate } from "./translate";
import type { Report, Said } from "./types";

// The AI rings the person when a call is finished. The phone asks "is anything waiting?" with a key that can do nothing else.

const VOICE = "ishita_enhi_customer";
const PER_DAY = 40;
const LONGEST = 4 * 60; // seconds
const GONE = { problem: "This is no longer here." };
const OVER = { problem: "This conversation is over." };
const FAILED = { problem: "The assistant could not answer. Please try again." };

const hash = (key: string) => createHash("sha256").update(key).digest("hex");

/** A key for one phone. It only says whether the AI is waiting to talk, so it is no use to anyone else. */
export async function newRingKey(user: User) {
  const key = randomBytes(32).toString("base64url");
  await query("insert into ring_keys (key_hash, user_id) values ($1, $2)", [hash(key), user.id]);
  await query("delete from ring_keys where user_id = $1 and key_hash not in (select key_hash from ring_keys where user_id = $1 order by created_at desc limit 5)", [user.id]);
  return { key };
}

/** For the phone while the app is closed. No names, because this can be read on a locked phone. */
export async function whatRings(key: string) {
  const [owner] = await query<{ user_id: string }>("select user_id from ring_keys where key_hash = $1", [hash(key)]);
  if (!owner) return null;
  const [now] = await query<{ ring: string | null; busy: boolean }>(
    `select (select id from call_backs where user_id = $1 and started_at is null and answer is null and closed_at is null and created_at > now() - interval '2 hours' order by created_at desc limit 1) as ring,
            exists (select 1 from call_sessions s where user_id = $1 and context ? 'ring' and started_at > now() - interval '10 minutes'
              and not exists (select 1 from call_backs where session_id = s.id)) as busy`,
    [owner.user_id],
  );
  return now;
}

type Row = { id: string; lines: Said[]; language: Language; turn: number; quiet: number; age: number; started: boolean; over: boolean; answer: Answer | null; session_id: string; contact: string | null; scene: string | null; report: Report };

async function own(user: User, id: string) {
  const [row] = await query<Row>(
    `select b.id, b.lines, b.language, b.turn, b.quiet, extract(epoch from now() - b.started_at)::int as age, b.started_at is not null as started, b.ended_at is not null as over, b.answer, b.session_id,
            s.context->'plan'->>'contact' as contact, s.context->>'scene' as scene, e.data as report
       from call_backs b join call_sessions s on s.id = b.session_id join extracted_information e on e.session_id = s.id where b.id = $1 and b.user_id = $2`,
    [id, user.id],
  );
  return row;
}
const aboutOf = (user: User, row: Row): About => ({ name: user.first_name, reader: user.language, voice: user.ai_voice ?? "female", contact: row.contact, played: !!row.scene, report: row.report });

export async function getCallback(user: User, id: string) {
  const row = await own(user, id);
  return row ? { id: row.id, session: row.session_id, contact: row.contact, summary: row.report.summary, answer: row.answer, lines: row.lines } : null;
}

/** The person picked up. It starts from the beginning if an earlier try had no answer in it. */
export async function startCallback(user: User, id: string) {
  const row = await own(user, id);
  if (!row) return GONE;
  if (row.answer) return { problem: "You have already answered this call." };
  if (await overLimit(user, "callback", PER_DAY)) return { problem: "You have reached today’s limit. The report is in your calls." };
  const say = opening(aboutOf(user, row));
  const lines: Said[] = [{ speaker: "ai", content: say, language: user.language }];
  await query("update call_backs set started_at = now(), ended_at = null, closed_at = null, turn = 0, quiet = 0, language = $3, lines = $4 where id = $1 and user_id = $2", [id, user.id, user.language, JSON.stringify(lines)]);
  return { id, turn: 0, say, language: user.language, end: false, audio: await voiced(say, VOICE, user.language, user.ai_voice ?? undefined) };
}

export async function callbackTurn(user: User, id: string, input: Record<string, unknown>) {
  const row = await own(user, id);
  if (!row) return GONE;
  if (!row.started || row.over) return OVER;
  if (input.turn !== row.turn) return { problem: "This part was already answered." };
  try {
    const about = aboutOf(user, row);
    const said = row.lines;
    if (input.interrupted === true && said.length) said[said.length - 1].cut = true;
    const next = await nextReply(
      { instructions: instructions(about, todayInIndia()), known: `${knownFacts(about)} ${opening(about)}`, said, heard: await heardIn(input, row.language), state: { language: row.language, quiet: row.quiet }, voice: about.voice, lateIn: row.age > LONGEST },
      think,
      translate,
    );
    const audio = await voiced(next.ai.content, VOICE, next.state.language, about.voice);
    const lines = [...said, ...(next.person ? [next.person] : []), next.ai];
    const [saved] = await query("update call_backs set turn = turn + 1, quiet = $4, language = $5, lines = $6, ended_at = case when $7 then now() end where id = $1 and user_id = $2 and turn = $3 and ended_at is null returning id", [id, user.id, row.turn, next.state.quiet, next.state.language, JSON.stringify(lines), !!next.end]);
    if (!saved) return OVER;
    return { turn: row.turn + 1, heard: next.person?.content ?? null, say: next.ai.content, language: next.state.language, end: !!next.end, audio };
  } catch (error) {
    log("Callback turn", error);
    return FAILED;
  }
}

/** Writes down what the person wants, once. A new call only becomes a plan: they check it and start it themselves. */
export async function finishCallback(user: User, id: string) {
  await query("update call_backs set ended_at = coalesce(ended_at, now()) where id = $1 and user_id = $2 and started_at is not null", [id, user.id]);
  const row = await own(user, id);
  if (!row) return GONE;
  if (!row.answer && row.over) {
    try {
      const read = await readAnswer(aboutOf(user, row), row.lines, todayInIndia());
      // Nobody spoke, so it stays open and can be answered from the home page.
      if (read) await keep(user, row, read);
    } catch (error) {
      log("Callback answer", error);
      return { problem: "Your answer could not be saved yet. Please try again." };
    }
  }
  return (await getCallback(user, id)) ?? GONE;
}

async function keep(user: User, row: Row, { request, same, ...read }: NonNullable<Awaited<ReturnType<typeof readAnswer>>>) {
  // Taken first, so a second tap cannot write two plans.
  const [mine] = await query("update call_backs set answer = $3 where id = $1 and user_id = $2 and answer is null returning id", [row.id, user.id, JSON.stringify({ ...read, task: null, reminded: false })]);
  if (!mine) return;
  let answer: Answer = { ...read, task: null, reminded: false };
  if (read.wish === "call" && request) {
    const [before] = same ? await query<{ task_id: string | null; phone: string | null; language: string | null }>("select task_id, context->'plan'->>'phone' as phone, context->'plan'->>'language' as language from call_sessions where id = $1", [row.session_id]) : [];
    const write = () => addTask(user, request, { ...(same && row.contact && { contact: row.contact }), ...(before?.phone && { phone: before.phone }), ...(before?.language && { language: before.language }) });
    // Now and then one plan cannot be used, and the next one can.
    let made = await write();
    if ("problem" in made) made = await write();
    if ("id" in made) answer = { ...answer, task: made.id };
  }
  // A wish that could not become a plan is not lost.
  if (read.wish === "remind" || (read.wish === "call" && !answer.task)) {
    await query("insert into follow_up_reminders (user_id, session_id, content, due_on) values ($1, $2, $3, $4)", [user.id, row.session_id, read.note.slice(0, 500), read.due_on]);
    answer = { ...answer, reminded: true };
  }
  await query("update call_backs set answer = $3 where id = $1 and user_id = $2", [row.id, user.id, JSON.stringify(answer)]);
}

/** "Not now" on the home page. The report stays in the calls. */
export async function closeCallback(user: User, id: string) {
  await query("update call_backs set closed_at = now() where id = $1 and user_id = $2", [id, user.id]);
  return {};
}

/** The newest result that nobody has answered yet, for the home page. */
export async function waitingCallback(user: User) {
  const [row] = await query<{ id: string; contact: string | null; kind: string; summary: string }>(
    `select b.id, s.context->'plan'->>'contact' as contact, s.kind, e.summary from call_backs b join call_sessions s on s.id = b.session_id join extracted_information e on e.session_id = s.id
      where b.user_id = $1 and b.answer is null and b.closed_at is null and b.created_at > now() - interval '1 day' order by b.created_at desc limit 1`,
    [user.id],
  );
  return row ?? null;
}

/** Used right after a report is saved. Asked again, it changes nothing. */
export const ringAbout = (user: User, session: string) =>
  oneAtATime(LOCK, (run) => run("insert into call_backs (user_id, session_id, language) select $1, id, $3 from call_sessions where id = $2 on conflict (session_id) do nothing", [user.id, session, user.language]));

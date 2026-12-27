import "server-only";
import { createHmac } from "node:crypto";
import { isLanguage, LANGUAGES } from "./agents/language";
import { outgoing } from "./agents/outgoing";
import { approveTask, finishSession } from "./agents/sessions";
import type { Plan } from "./agents/types";
import { oneAtATime, query } from "./db";
import { allowedHour, FROM, mobileOf, readTime, TO, variablesFor, type Outcome } from "./dial";
import { readLines } from "./phone";
import type { User } from "./session";
import { same } from "./signature";
import { isUuid } from "./validate";
import { used } from "./wallet/meter";
import { EMPTY, hasCredit, metered } from "./wallet/wallet";

// Real calls that the AI makes for a person, now or at a set time. Off until all CALLER_ settings are there.

const LOCK = 7004;
const PER_DAY = 10; // for each person
const ALL_PER_DAY = 100; // for the whole app, so the cost has a ceiling
const LATE = 30; // minutes. A server that was down must not ring people hours later.
const GONE = { problem: "This is no longer here." };

function settings() {
  const { SARVAM_ORG_ID: org, SARVAM_WORKSPACE_ID: space, SARVAM_VOICE_AGENTS_KEY: key, CALLER_APP_ID: app, CALLER_APP_VERSION: version, CALLER_CONNECTION_ID: connection, CALLER_LINE: line, CALLER_RESULTS_URL: results, LINE_KEY: secret } = process.env;
  const number = readLines(process.env.PHONE_LINES).get(line ?? "");
  return org && space && key && app && Number(version) > 0 && connection && number && results && secret ? { org, space, key, app, version: Number(version), connection, number, results, secret } : null;
}
export const callingState = () => ({ on: !!settings(), from: FROM, to: TO });
const keyOf = (id: string, secret: string) => createHmac("sha256", secret).update(`real-call:${id}`).digest("hex");

export type RealCall = { id: string; state: "waiting" | "calling" | "done" | "failed" | "stopped"; due_at: string };
/** The newest real call of a task. */
export async function getRealCall(user: User, task: string) {
  const [call] = await query<RealCall>("select id, state, due_at from real_calls where task_id = $1 and user_id = $2 order by created_at desc limit 1", [task, user.id]);
  return { call: call ?? null };
}

/** The person has seen the plan, the number and the time, and says yes. */
export async function askRealCall(user: User, task: string, input: { plan?: unknown; at?: unknown }) {
  if (!settings()) return { problem: "Real calls are not open yet. You can test the call first." };
  // Visitors of the demo page can never ring anyone.
  if (!(await query("select 1 from users where id = $1 and not guest", [user.id])).length) return { problem: "Please log in first." };
  const phone = mobileOf((input.plan as Plan | undefined)?.phone);
  if (!phone) return { problem: "Add an Indian mobile number with 10 digits." };
  const time = readTime(input.at);
  if ("problem" in time) return time;
  if (!(await hasCredit(user))) return EMPTY;
  const approved = await approveTask(user, task, input.plan);
  if (!("id" in approved)) return approved;
  return oneAtATime(LOCK, async (run) => {
    const [now] = await run<{ mine: number; everyone: number; open: number }>(
      `select count(*) filter (where user_id = $1 and created_at > now() - interval '1 day')::int as mine, count(*) filter (where created_at > now() - interval '1 day')::int as everyone,
              count(*) filter (where task_id = $2 and state in ('waiting', 'calling'))::int as open from real_calls`, [user.id, task]);
    if (now.open) return { problem: "This call is already set." };
    if (now.mine >= PER_DAY || now.everyone >= ALL_PER_DAY) return { problem: "Today’s limit for real calls is reached. Please try again tomorrow." };
    const [call] = await run<RealCall>("insert into real_calls (user_id, task_id, phone, due_at) values ($1, $2, $3, $4) returning id, state, due_at", [user.id, task, phone, time.due]);
    return { call };
  });
}

/** Only a call that has not started can be stopped. */
export async function stopRealCall(user: User, task: string) {
  const [stopped] = await query("update real_calls set state = 'stopped' where task_id = $1 and user_id = $2 and state = 'waiting' returning id", [task, user.id]);
  return stopped ? getRealCall(user, task) : { problem: "The call has already started." };
}

type Due = { id: string; user_id: string; phone: string; plan: Plan; ready: boolean; late: boolean } & Pick<User, "first_name">;
/** Rings everyone whose time has come. Each call is taken once, also when two of these run together. */
export async function dialDue() {
  const set = settings();
  if (!set) return;
  // Sarvam never told us how these ended.
  await query("update real_calls set state = 'failed' where state = 'calling' and dialled_at < now() - interval '1 hour'");
  const due = await query<Due>(
    `with mine as (update real_calls set state = 'calling', dialled_at = now() where id in (select id from real_calls where state = 'waiting' and due_at <= now() order by due_at limit 3 for update skip locked) returning *)
     select m.id, m.user_id, m.phone, t.plan, t.status = 'approved' as ready, m.due_at < now() - make_interval(mins => ${LATE}) as late, u.first_name
       from mine m join outgoing_tasks t on t.id = m.task_id join users u on u.id = m.user_id`);
  await Promise.all(due.map(async (call) => {
    try {
      if (!call.ready || call.late || !allowedHour(Date.now()) || !(await hasCredit({ id: call.user_id } as User))) throw new Error("This call may not start now");
      const language = isLanguage(call.plan.language) ? call.plan.language : "hi";
      const response = await fetch(`${process.env.CALLER_API ?? "https://apps.sarvam.ai/api/outbounds"}/v1/orgs/${set.org}/workspaces/${set.space}/outbounds`, {
        method: "POST", signal: AbortSignal.timeout(15_000), headers: { "X-API-Key": set.key, "content-type": "application/json" },
        body: JSON.stringify({
          app_config: {
            app_id: set.app, app_version: set.version, connection_config: { connection_id: set.connection, agent_phone_number: set.number }, agent_variables: variablesFor(call.plan, call.first_name),
            // The first words are ours, so the AI always says that it is an AI and for whom it calls. The agent speaks as a woman, whatever the person chose for the app.
            app_overrides: { initial_bot_message: outgoing.greeting({ name: call.first_name, plan: call.plan, reader: language, voice: "female" }, language), initial_language_name: LANGUAGES[language].name.split(",")[0] },
          },
          user_config: { user_phone_number: call.phone },
          webhook_config: { url: set.results, metadata: { call: call.id, key: keyOf(call.id, set.secret) } },
        }),
      });
      if (!response.ok) throw new Error(`Sarvam answered ${response.status}`);
      const { attempt_id } = await response.json();
      await query("update real_calls set attempt_id = $2 where id = $1", [call.id, String(attempt_id ?? "").slice(0, 200)]);
    } catch (error) {
      // Not tried again: the phone may already have rung.
      console.error("A real call did not start:", error instanceof Error ? error.message : "unknown error");
      await query("update real_calls set state = 'failed' where id = $1 and state = 'calling'", [call.id]);
    }
  }));
}

/** Saves how a call ended. The report is written afterwards. False when the message is not for a call of ours. */
export async function saveOutcome({ id, key, call }: Outcome): Promise<false | (() => Promise<unknown>) | null> {
  const secret = process.env.LINE_KEY;
  if (!secret || !isUuid(id) || !same(key, keyOf(id, secret))) return false;
  const saved = await oneAtATime(LOCK, async (run) => {
    const [mine] = await run<{ task_id: string } & User>(
      `update real_calls r set state = 'done' from users u where r.id = $1 and r.state in ('calling', 'failed') and r.dialled_at is not null and u.id = r.user_id
       returning r.task_id, u.id, u.email, u.phone, u.first_name, u.language, u.ai_voice, u.google_id is not null as google`, [id]);
    if (!mine) return null; // Sarvam may send the same message twice.
    const [task] = await run<{ plan: Plan }>("select plan from outgoing_tasks where id = $1", [mine.task_id]);
    const context = { name: mine.first_name, reader: mine.language, voice: "female" as const, plan: task.plan };
    const [session] = await run<{ id: string }>(
      `insert into call_sessions (user_id, kind, task_id, context, language, started_at, ended_at, end_reason, interaction_id)
       values ($1, 'outgoing', $2, $3, $4, $5, $6, 'person_ended', $7) on conflict (interaction_id) do nothing returning id`,
      [mine.id, mine.task_id, context, call?.lines.at(-1)?.language ?? task.plan.language, call?.started ?? new Date(), call?.ended ?? new Date(), call?.interaction ?? `none:${id}`]);
    if (!session) return null;
    for (const [i, said] of (call?.lines ?? []).entries())
      await run("insert into call_transcripts (session_id, no, speaker, content, language) values ($1, $2, $3, $4, $5)", [session.id, i + 1, said.speaker, said.content, said.language]);
    return { user: mine, session: session.id };
  });
  if (!saved) return null;
  const seconds = call ? (call.ended.getTime() - call.started.getTime()) / 1000 : 0;
  return () => metered(saved.user, "phone", saved.session, () => {
    if (seconds > 0) { used("agent", seconds); used("phone", seconds); }
    return finishSession(saved.user, saved.session);
  });
}

import "server-only";
import { agentVariables, cleanCard, type Card } from "@/lib/card";
import { oneAtATime, query } from "@/lib/db";
import { belongsToCall } from "@/lib/interaction";
import { decide, type Line, type Result } from "@/lib/proof";
import { draftCard, fetchTranscript, readTranscript } from "@/lib/sarvam";
import { requireUser, type User } from "@/lib/session";
import { isUuid, todayInIndia } from "@/lib/validate";
import { forFree, used } from "@/lib/wallet/meter";
import { EMPTY, hasCredit, metered } from "@/lib/wallet/wallet";

const PER_DAY = 10; // for each person
const ALL_PER_DAY = 60; // for the whole app, so the cost has a ceiling
const AT_ONCE = 3; // Sarvam allows 4 on our plan. One line stays free.
const DRAFTS_PER_DAY = 40;

type Problem = { problem: string };

async function ownTask(userId: string, id: unknown) {
  if (!isUuid(id)) return undefined;
  const [task] = await query<{ id: string; request: string; card: Card | null }>("select id, request, card from tasks where id = $1 and user_id = $2", [id, userId]);
  return task;
}

/** Writes a first call plan from the request. The person checks it before anything is said. */
export async function prepareCard(taskId: string): Promise<{ card: Card } | Problem> {
  const user = await requireUser();
  const task = await ownTask(user.id, taskId);
  if (!task) return { problem: "This call is no longer on your list." };
  if (task.card) return { card: task.card };
  const key = `draft:${user.id}`;
  const [{ count }] = await query<{ count: number }>("select count(*)::int as count from auth_attempts where key = $1 and at > now() - interval '1 day'", [key]);
  if (count >= DRAFTS_PER_DAY) return { problem: "You have reached today’s limit for new plans. Fill in the plan yourself, or come back tomorrow." };
  await query("insert into auth_attempts (key) values ($1)", [key]);
  try {
    const { kind, ...draft } = await draftCard(task.request, user.first_name, todayInIndia());
    if (kind === "not_allowed") return { problem: "AskByCall does not make this kind of call. It can book appointments, ask shops and follow up on repairs." };
    const { card } = cleanCard(draft);
    if (card) return { card };
  } catch (error) {
    console.error("Call plan failed:", error instanceof Error ? error.message : "unknown error");
  }
  return { problem: "The plan could not be written for you. Please fill it in." };
}

export type Started = { call: string; variables: Record<string, string> };

export async function startPractice(taskId: string, input: Card): Promise<Started | Problem | { wrong: (keyof Card)[] }> {
  const user = await requireUser();
  const task = await ownTask(user.id, taskId);
  if (!task) return { problem: "This call is no longer on your list." };
  const { card, wrong } = cleanCard(input ?? {});
  if (!card) return { wrong };
  if (!(await hasCredit(user))) return EMPTY;
  return oneAtATime(7001, async (run) => {
    const [now] = await run<{ mine: number; everyone: number; live: number; talking: boolean }>(
      `select count(*) filter (where user_id = $1 and connected_at is not null)::int as mine,
              count(*) filter (where connected_at is not null)::int as everyone,
              count(*) filter (where ended_at is null and started_at > now() - interval '200 seconds')::int as live,
              coalesce(bool_or(user_id = $1 and ended_at is null and connected_at is not null and started_at > now() - interval '200 seconds'), false) as talking
         from practice_calls where started_at > now() - interval '1 day'`,
      [user.id],
    );
    if (now.talking) return { problem: "You already have a practice call open. End it, or wait three minutes." };
    if (now.mine >= PER_DAY) return { problem: `You have used your ${PER_DAY} practice calls for today. Come back tomorrow.` };
    if (now.everyone >= ALL_PER_DAY) return { problem: "All practice calls for today are used. Come back tomorrow." };
    if (now.live >= AT_ONCE) return { problem: "All lines are busy. Try again in a minute." };
    await run("update tasks set card = $1 where id = $2", [card, task.id]);
    const [row] = await run<{ id: string }>("insert into practice_calls (user_id, task_id, card) values ($1, $2, $3) returning id", [user.id, task.id, card]);
    return { call: row.id, variables: agentVariables(card, user.first_name) };
  });
}

/** Saved as soon as the call connects, so the result is not lost if the app closes. */
export async function noteConversation(callId: string, interactionId: string) {
  const user = await requireUser();
  if (!isUuid(callId)) return;
  const [call] = await query<{ connected_at: Date | null }>("select connected_at from practice_calls where id = $1 and user_id = $2 and interaction_id is null", [callId, user.id]);
  if (!call?.connected_at || !belongsToCall(interactionId, call.connected_at)) return;
  await query("update practice_calls set interaction_id = $1 where id = $2 and interaction_id is null and not exists (select 1 from practice_calls where interaction_id = $1)", [interactionId, callId]);
}

export type Finished = { result: Result; lines: Line[] };

/** Marks the call as over, then reads the transcript from Sarvam. The phone's copy is never trusted. */
export async function finishPractice(callId: string): Promise<Finished | Problem> {
  const user = await requireUser();
  if (!isUuid(callId)) return { problem: "This practice call was not found." };
  return metered(user, "practice", callId, () => finishFor(user, callId));
}

const LONGEST = 200; // seconds. The phone tells us late when its app was closed.
async function finishFor(user: User, callId: string): Promise<Finished | Problem> {
  const [call] = await query<{ seconds: number | null; card: Card; interaction_id: string | null; result: Result | null; transcript: Line[] | null }>(
    `update practice_calls set ended_at = coalesce(ended_at, now()) where id = $1 and user_id = $2
     returning card, interaction_id, result, transcript,
               (select extract(epoch from now() - old.connected_at)::int from practice_calls old where old.id = practice_calls.id and old.ended_at is null) as seconds`,
    [callId, user.id],
  );
  if (!call) return { problem: "This practice call was not found." };
  if (call.result && call.transcript) return { result: call.result, lines: call.transcript };
  // Counted once, when the call ends.
  if (call.seconds) used("agent", Math.min(call.seconds, LONGEST));
  if (!call.interaction_id) forFree();
  if (!call.interaction_id) return { problem: "The call ended before it connected. Please try again." };
  try {
    let lines = await fetchTranscript(call.interaction_id);
    // The last words can arrive a moment after the call ends.
    await new Promise((done) => setTimeout(done, 1500));
    const later = await fetchTranscript(call.interaction_id);
    if (later.length >= lines.length) lines = later;
    const result: Result = lines.some((line) => line.role === "user")
      ? decide(lines, await readTranscript(call.card, lines, user.language, todayInIndia()), call.card)
      : { status: "not_done", answer: "Nobody answered the AI, so there is no result.", why: null, proof: null, when: null, price: null, next_step: null };
    await query("update practice_calls set transcript = $1, result = $2 where id = $3", [JSON.stringify(lines), result, callId]);
    return { result, lines };
  } catch (error) {
    console.error("Practice result failed:", error instanceof Error ? error.message : "unknown error");
    return { problem: "The call is over, but its result could not be checked. Try the check again." };
  }
}

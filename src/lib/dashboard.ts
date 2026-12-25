import "server-only";
import { query } from "./db";
import type { CallKind, Day, Filters, Range } from "./figures";
import type { User } from "./session";
import { todayInIndia } from "./validate";

// Everything the dashboard shows, always found by the person's own id.

const LOCAL = "s.started_at at time zone 'Asia/Kolkata'";
const KIND = "case when s.interaction_id is not null then 'phone' when s.kind = 'outgoing' then 'practice' else 'app' end";
const FROM = "call_sessions s left join extracted_information e on e.session_id = s.id";
export const PAGE = 20;

export type CallRow = {
  id: string; kind: CallKind; at: string; day: string; time: string; who: string | null; number: string | null; summary: string | null;
  urgency: string | null; status: string | null; seconds: number | null; running: boolean;
};
// Only a phone call has a true length. A talk in the app can stay open long after the last word.
const ROW = `s.id, ${KIND} as kind, to_char(${LOCAL}, 'FMDD Mon, FMHH12:MI AM') as at, to_char(${LOCAL}, 'YYYY-MM-DD') as day, to_char(${LOCAL}, 'HH24:MI') as time,
  coalesce(e.data->>'caller_name', e.data->>'organization', s.context->'plan'->>'contact') as who, s.context->>'from' as number, e.summary,
  e.data->>'urgency' as urgency, e.data->>'status' as status, s.ended_at is null as running,
  case when s.interaction_id is not null then extract(epoch from s.ended_at - s.started_at)::int end as seconds`;

export type Totals = { calls: number; calls_before: number; seconds: number; seconds_before: number; needs: number; needs_before: number };
export type ReminderRow = { id: string; session_id: string; content: string; due: string | null; late: boolean; today: boolean; done: boolean; who: string | null; urgent: boolean };

const REMINDER = `r.id, r.session_id, r.content, to_char(r.due_on, 'FMDD Mon') as due, coalesce(r.due_on < $2::date, false) as late, coalesce(r.due_on = $2::date, false) as today,
  r.done_at is not null as done, coalesce(e.data->>'caller_name', e.data->>'organization', s.context->'plan'->>'contact', s.context->>'from') as who, coalesce(e.data->>'urgency' = 'urgent', false) as urgent`;
const REMINDER_FROM = "follow_up_reminders r join call_sessions s on s.id = r.session_id left join extracted_information e on e.session_id = r.session_id";

export async function getOverview(user: User, days: Range) {
  const today = todayInIndia();
  const mine = [user.id, today, days];
  // The first day of this range, and of the one before it.
  const start = "(($2::date - $3::int + 1)::timestamp at time zone 'Asia/Kolkata')";
  const before = "(($2::date - 2 * $3::int + 1)::timestamp at time zone 'Asia/Kolkata')";
  const [daily, [totals], times, callers, recent, urgent, reminders, [open], [longest], [ever]] = await Promise.all([
    query<Day>(
      `select to_char(d, 'YYYY-MM-DD') as day, count(s.id) filter (where s.interaction_id is not null)::int as phone, count(s.id) filter (where s.interaction_id is null)::int as app
         from generate_series($2::date - $3::int + 1, $2::date, interval '1 day') d left join call_sessions s on s.user_id = $1 and (${LOCAL})::date = d::date
        group by d order by d`, mine),
    query<Totals>(
      `select count(*) filter (where now)::int as calls, count(*) filter (where not now)::int as calls_before,
              coalesce(sum(seconds) filter (where now), 0)::int as seconds, coalesce(sum(seconds) filter (where not now), 0)::int as seconds_before,
              count(*) filter (where now and needs)::int as needs, count(*) filter (where not now and needs)::int as needs_before
         from (select s.started_at >= ${start} as now, greatest(0, extract(epoch from s.ended_at - s.started_at)) as seconds, coalesce(e.data->>'urgency' in ('soon', 'urgent'), false) as needs
                 from ${FROM} where s.user_id = $1 and s.interaction_id is not null and s.started_at >= ${before}) x`, mine),
    query<{ part: number; count: number }>(
      `select floor(extract(hour from ${LOCAL}) / 6)::int as part, count(*)::int as count from call_sessions s
        where s.user_id = $1 and s.interaction_id is not null and s.started_at >= ${start} group by 1`, mine),
    query<{ number: string; who: string | null; count: number }>(
      `select s.context->>'from' as number, (array_agg(coalesce(e.data->>'caller_name', e.data->>'organization') order by s.started_at desc) filter (where coalesce(e.data->>'caller_name', e.data->>'organization') is not null))[1] as who, count(*)::int as count
         from ${FROM} where s.user_id = $1 and s.interaction_id is not null and s.context->>'from' is not null and s.started_at >= ${start}
        group by 1 order by count desc, max(s.started_at) desc limit 5`, mine),
    query<CallRow>(`select ${ROW} from ${FROM} where s.user_id = $1 order by s.started_at desc limit 6`, [user.id]),
    // An urgent call with reminders shows up as its reminders, and is handled when they are done.
    query<CallRow>(
      `select ${ROW} from ${FROM} where s.user_id = $1 and s.interaction_id is not null and e.data->>'urgency' = 'urgent' and s.started_at > now() - interval '7 days'
          and not exists (select 1 from follow_up_reminders r where r.session_id = s.id) order by s.started_at desc limit 3`, [user.id]),
    query<ReminderRow>(`select ${REMINDER} from ${REMINDER_FROM} where r.user_id = $1 and r.done_at is null order by urgent desc, r.due_on nulls last, r.created_at desc limit 5`, [user.id, today]),
    query<{ count: number; late: number }>("select count(*)::int as count, count(*) filter (where due_on < $2::date)::int as late from follow_up_reminders where user_id = $1 and done_at is null", [user.id, today]),
    query<{ id: string; request: string; age: number; total: number }>("select id, request, greatest(0, $2::date - waiting_since) as age, (count(*) over ())::int as total from tasks where user_id = $1 order by waiting_since, created_at limit 1", [user.id, today]),
    query<{ phone: boolean }>("select exists (select 1 from call_sessions where user_id = $1 and interaction_id is not null) as phone", [user.id]),
  ]);
  return { daily, totals, times, callers, recent, urgent, reminders, open, longest, hadCall: ever.phone };
}

/** The list of calls with the person's search and filters. The export uses it too. */
export async function listCalls(user: User, { q, kind, needs, days, page }: Filters, size = PAGE) {
  const values: unknown[] = [user.id];
  const where = ["s.user_id = $1"];
  const add = (value: unknown) => `$${values.push(value)}`;
  if (kind) where.push(`${KIND} = ${add(kind)}`);
  if (needs) where.push("e.data->>'urgency' in ('soon', 'urgent')");
  if (days) where.push(`(${LOCAL})::date > ${add(todayInIndia())}::date - ${add(days)}::int`);
  if (q) {
    const like = add(`%${q.replace(/[\\%_]/g, "\\$&")}%`);
    where.push(`(e.summary ilike ${like} or e.data->>'message' ilike ${like} or e.data->>'caller_name' ilike ${like} or e.data->>'organization' ilike ${like} or s.context->>'from' ilike ${like}
      or s.context->'plan'->>'contact' ilike ${like} or exists (select 1 from call_transcripts t where t.session_id = s.id and (t.content ilike ${like} or t.translation ilike ${like})))`);
  }
  const rows = await query<CallRow & { total: number; message: string | null }>(
    `select ${ROW}, e.data->>'message' as message, (count(*) over ())::int as total from ${FROM} where ${where.join(" and ")} order by s.started_at desc limit ${add(size)} offset ${add((page - 1) * size)}`,
    values,
  );
  return { rows, total: rows[0]?.total ?? 0 };
}

export async function getReminders(user: User) {
  const values = [user.id, todayInIndia()];
  const [open, done] = await Promise.all([
    query<ReminderRow>(`select ${REMINDER} from ${REMINDER_FROM} where r.user_id = $1 and r.done_at is null order by r.due_on nulls last, r.created_at desc limit 200`, values),
    query<ReminderRow>(`select ${REMINDER} from ${REMINDER_FROM} where r.user_id = $1 and r.done_at is not null order by r.done_at desc limit 20`, values),
  ]);
  return { open, done };
}

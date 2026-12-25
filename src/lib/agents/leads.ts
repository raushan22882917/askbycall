import "server-only";
import { query } from "../db";
import type { User } from "../session";
import { phoneKey, type Lead } from "./minutes";

// The leads the AI found. Everything is found by the person's own id.

type Run = typeof query;
export const STAGES = ["new", "contacted", "won", "lost"] as const;

/** Saves a lead, or adds what is new to the one with the same number. The person's own stage stays. */
export async function keepLead(run: Run, userId: string, sessionId: string, lead: Lead, dialled: string | null) {
  const phone = lead.phone ?? dialled;
  // What was not said this time does not remove what is known.
  const data = Object.fromEntries(Object.entries({ ...lead, phone }).filter(([, value]) => value !== null));
  const [saved] = await run<{ id: string }>(
    `insert into leads (user_id, phone_key, data) values ($1, $2, $3)
     on conflict (user_id, phone_key) do update set data = leads.data || excluded.data, updated_at = now() returning id`,
    [userId, phoneKey(phone), data],
  );
  await run("update call_sessions set lead_id = $1 where id = $2", [saved.id, sessionId]);
}

const COLUMNS = `l.id, l.stage, l.created_at, l.updated_at, l.data->>'name' as name, l.data->>'phone' as phone, l.data->>'company' as company, l.data->>'wants' as wants, l.data->>'budget' as budget,
  l.data->>'timing' as timing, l.data->>'interest' as interest, l.data->>'next' as next, l.data->>'words' as words, (select count(*)::int from call_sessions where lead_id = l.id) as calls`;

export const listLeads = (user: User) =>
  query(`select ${COLUMNS} from leads l where l.user_id = $1 order by l.stage in ('won', 'lost'), array_position(array['hot', 'warm', 'cold'], l.data->>'interest'), l.updated_at desc limit 200`, [user.id]);

export async function getLead(user: User, id: string) {
  const [lead] = await query(`select ${COLUMNS} from leads l where l.id = $1 and l.user_id = $2`, [id, user.id]);
  if (!lead) return null;
  const sessions = await query("select s.id, s.kind, s.started_at, e.summary from call_sessions s left join extracted_information e on e.session_id = s.id where s.lead_id = $1 and s.user_id = $2 order by s.started_at desc limit 30", [id, user.id]);
  return { ...lead, sessions };
}

export async function setStage(user: User, id: string, stage: unknown) {
  if (!STAGES.includes(stage as (typeof STAGES)[number])) return { problem: "Please choose a stage." };
  const [done] = await query("update leads set stage = $3 where id = $1 and user_id = $2 returning id", [id, user.id, stage]);
  return done ? {} : { problem: "This is no longer here." };
}

export async function deleteLead(user: User, id: string) {
  await query("delete from leads where id = $1 and user_id = $2", [id, user.id]);
  return {};
}

export const listMinutes = (user: User) =>
  query(
    `select s.id, s.kind, s.started_at, s.lead_id, e.minutes->>'title' as title, coalesce(s.context->'plan'->>'contact', e.data->>'caller_name', e.data->>'organization') as contact,
       jsonb_array_length(e.minutes->'points') as points, jsonb_array_length(e.minutes->'decisions') as decisions, jsonb_array_length(e.minutes->'tasks') as tasks
     from call_sessions s join extracted_information e on e.session_id = s.id where s.user_id = $1 and e.minutes is not null order by s.started_at desc limit 100`,
    [user.id],
  );

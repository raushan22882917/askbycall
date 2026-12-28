import "server-only";
import { oneAtATime, query } from "../db";
import type { User } from "../session";
import { cleanRequest, isUuid, todayInIndia } from "../validate";
import { clean, nextReply, type Heard } from "./engine";
import { mustNotSay, secretIn, withoutSecrets } from "./guard";
import { activeStatus, cleanHandling, MOST_STATUS, untilAfter, type Handling, type Status } from "./handling";
import { ownQuestions } from "./questions";
import { incoming } from "./incoming";
import { isLanguage, type AiVoice, type Language } from "./language";
import { settingsFor } from "./knowledge";
import { keepLead } from "./leads";
import { analyse, type Analysis } from "./minutes";
import { callLanguage, cleanPlan, draftPlan, outgoing } from "./outgoing";
import { cleanPaper, openPaper, readPaper } from "./paper";
import { againstTheRules } from "./rules";
import { isScene, otherVoice, OWN, playing, scenePlan, SCENES, writePart } from "./scenes";
import { dictate, listen, speak, think } from "./speech";
import { translate, withMeaning } from "./translate";
import { ringAbout, waitingCallback } from "./callbacks";
import { ACTIONS, type Agent, type Kind, type Plan, type Report, type Said } from "./types";
import { noted, summed, type Done } from "./work";

// Connects the two assistants to the database. Everything is found by the person's own id.

const PER_DAY = 40; // conversations for each person
const ALL_PER_DAY = 400; // for the whole app, so the cost has a ceiling
const PLANS_PER_DAY = 40;
const NOTES_PER_DAY = 80; // Spoken answers of the setup are such notes.
const LONGEST = 5 * 60; // seconds, for an assistant without a pace of its own
const MOST_SOUND = 30 * 32_000; // Sarvam takes 30 seconds at once.
export const LOCK = 7002;

const GONE = { problem: "This is no longer here." };
const FAILED = { problem: "The assistant could not answer. Please try again." };
const AGENTS = { incoming, outgoing } as unknown as Record<Kind, Agent<unknown, Report>>;

export const log = (what: string, error: unknown) => console.error(`${what} failed:`, error instanceof Error ? error.message : "unknown error");

export async function overLimit(user: User, name: string, limit: number) {
  const key = `${name}:${user.id}`;
  await query("insert into auth_attempts (key) values ($1)", [key]);
  const [{ count }] = await query<{ count: number }>("select count(*)::int as count from auth_attempts where key = $1 and at > now() - interval '1 day'", [key]);
  return count > limit;
}

const TOMORROW = { problem: "You have reached today’s limit. Please come back tomorrow." };

// ---- Settings of the incoming assistant ----

export async function getSettings(user: User): Promise<{ language: Language; note: string; handling: Handling | null; knowledge: string; wishes: string; status: Status | null }> {
  const [row] = await query<{ language: string; note: string; handling: unknown; knowledge: string; wishes: string; status: unknown }>("select language, caller_note as note, handling, knowledge, wishes, status from ai_agent_settings where user_id = $1", [user.id]);
  return { language: isLanguage(row?.language) ? row.language : user.language, note: row?.note ?? "", handling: cleanHandling(row?.handling), knowledge: row?.knowledge ?? "", wishes: row?.wishes ?? "", status: activeStatus(row?.status) };
}

export const MOST_KNOWLEDGE = 6000;
export const MOST_WISHES = 1500;

const SAVES_PER_DAY = 40;
/** What the person writes on the website for their receptionist. Line breaks stay. */
export async function saveKnowledge(user: User, input: { knowledge: unknown; wishes: unknown }) {
  const typed = (value: unknown) => (typeof value === "string" ? value.replace(/\r\n?/g, "\n").replace(/[^\S\n]+|[<>]/g, " ").replace(/\n{3,}/g, "\n\n").trim() : "");
  const [knowledge, wishes] = [typed(input.knowledge), typed(input.wishes)];
  const errors = {
    ...(knowledge.length > MOST_KNOWLEDGE && { knowledge: `Please use ${MOST_KNOWLEDGE} letters or fewer. This is ${knowledge.length}.` }),
    ...(wishes.length > MOST_WISHES && { wishes: `Please use ${MOST_WISHES} letters or fewer. This is ${wishes.length}.` }),
  };
  if (Object.keys(errors).length) return { errors };
  for (const [name, value] of Object.entries({ knowledge, wishes })) {
    const secret = secretIn(value);
    if (secret) return { errors: { [name]: `Please take this out, because the AI must never know a code or password: “${secret.slice(0, 80)}”` } };
  }
  const before = await getSettings(user);
  if ((knowledge || wishes) && (knowledge !== before.knowledge || wishes !== before.wishes)) {
    if (await overLimit(user, "receptionist-save", SAVES_PER_DAY)) return { errors: { wishes: "You have saved many times today. Please come back tomorrow." } };
    try {
      const problem = await againstTheRules(knowledge, wishes);
      if (problem) return { errors: problem };
    } catch (error) {
      log("Rules check", error);
      return { errors: { wishes: "We could not check this yet, so it is not saved. Please press Save again." } };
    }
  }
  await query(
    `insert into ai_agent_settings (user_id, language, knowledge, wishes) values ($1, $2, $3, $4)
     on conflict (user_id) do update set knowledge = $3, wishes = $4, updated_at = now()`,
    [user.id, user.language, knowledge, wishes],
  );
  return {};
}

/** Ready-made words need no check. */
const READY = ["Not available", "In a meeting", "Driving", "Sleeping"];
/** What callers hear right now. An empty text switches it off. */
export async function saveStatus(user: User, input: { text: unknown; minutes: unknown }): Promise<{ status: Status | null } | { problem: string }> {
  const text = typeof input.text === "string" ? input.text.replace(/[<>{}"\s]+/g, " ").trim() : "";
  const until = untilAfter(input.minutes ?? null);
  if (text.length > MOST_STATUS) return { problem: `Please use ${MOST_STATUS} letters or fewer. This is ${text.length}.` };
  if (until === undefined) return { problem: "Please choose how long." };
  if (text && !READY.includes(text)) {
    if (secretIn(text)) return { problem: "Please take the code or password out. The AI must never know it." };
    if (await overLimit(user, "receptionist-save", SAVES_PER_DAY)) return { problem: "You have changed this many times today. Please choose one of the ready answers." };
    try {
      const wrong = await againstTheRules("", text);
      if (wrong) return { problem: Object.values(wrong)[0] };
    } catch (error) {
      log("Rules check", error);
      return { problem: "We could not check this yet, so it is not saved. Please try again." };
    }
  }
  const status = text ? { text, until } : null;
  await query(
    `insert into ai_agent_settings (user_id, language, status) values ($1, $2, $3) on conflict (user_id) do update set status = $3, updated_at = now()`,
    [user.id, user.language, status && JSON.stringify(status)],
  );
  return { status };
}

export async function saveSettings(user: User, input: Record<string, unknown>) {
  const note = typeof input.note === "string" ? input.note.replace(/\s+/g, " ").trim() : "";
  if (!isLanguage(input.language) || note.length > 400) return { problem: "Please check the language and the note." };
  if (secretIn(note)) return { problem: "Please take the code or password out of the note." };
  const handling = input.handling === undefined ? null : cleanHandling(input.handling);
  if (input.handling !== undefined && !handling) return { problem: "Please check when the AI should answer, and the questions." };
  // The suggested questions are safe. New ones that the person wrote are read first.
  const asked = ownQuestions(handling?.questions ?? []);
  if (asked.length) {
    const before = (await getSettings(user)).handling?.questions ?? [];
    const fresh = asked.filter((one) => !before.includes(one));
    if (fresh.some(secretIn)) return { problem: "Please take the code or password out of your question." };
    if (fresh.length) {
      if (await overLimit(user, "receptionist-save", SAVES_PER_DAY)) return { problem: "You have changed this many times today. Please add your own questions tomorrow." };
      try {
        const wrong = await againstTheRules("", fresh.map((one) => `Ask the caller: ${one.replace(/[.!?।]+\s+/g, ", ")}`).join("\n"));
        if (wrong) return { problem: Object.values(wrong)[0].replace("Ask the caller: ", "") };
      } catch (error) {
        log("Rules check", error);
        return { problem: "We could not check your question yet, so it is not saved. Please try again." };
      }
    }
  }
  // Without new choices, the earlier ones stay.
  await query(
    `insert into ai_agent_settings (user_id, language, caller_note, handling) values ($1, $2, $3, $4)
     on conflict (user_id) do update set language = $2, caller_note = $3, handling = coalesce($4, ai_agent_settings.handling), updated_at = now()`,
    [user.id, input.language, note, handling && JSON.stringify(handling)],
  );
  return getSettings(user);
}

// ---- Tasks of the outgoing assistant ----

/** Words from a voice note. The sound is not kept. */
export async function hearRequest(user: User, audio: unknown) {
  const sound = readSound(audio);
  if (!sound) return { problem: "Nothing was heard. Please say it again." };
  if (await overLimit(user, "voice-note", NOTES_PER_DAY)) return TOMORROW;
  try {
    // Dictate writes what the person meant. If it is down, the plain words will do.
    const text = await dictate(sound).catch((error) => { log("Dictate", error); return listen(sound).then((heard) => heard.text); });
    return text ? { text } : { problem: "Nothing was heard. Please say it again." };
  } catch (error) {
    log("Voice note", error);
    return FAILED;
  }
}

/** `chosen` holds what the person picked with buttons. It goes into the plan as it is, so the AI cannot mix it up. */
export async function addTask(user: User, input: unknown, chosen: { when?: unknown; language?: unknown; contact?: unknown; phone?: unknown } = {}) {
  const request = cleanRequest(input);
  const typed = (value: unknown, most: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, most) : "");
  const phone = typed(chosen.phone, 20);
  if (!request) return { errors: { request: "Say what you need in 3 to 500 letters." } };
  if (phone && !/^\+?[\d\s()-]{3,20}$/.test(phone)) return { errors: { phone: "Check this number, or leave it empty." } };
  if (await overLimit(user, "task-plan", PLANS_PER_DAY)) return TOMORROW;
  try {
    const draft = await draftPlan(request, user.first_name, todayInIndia(), typed(chosen.contact, 80));
    if ("refused" in draft) return { problem: "AskByCall does not make this kind of call. It can ask about appointments, shops, suppliers and repairs." };
    if ("empty" in draft) return { errors: { request: "Please add what the AI should ask or arrange, such as “Ask if they are open on Sunday”." } };
    if (phone) draft.plan.phone = phone;
    draft.plan.when = typed(chosen.when, 100) || draft.plan.when;
    if (isLanguage(chosen.language)) draft.plan.language = chosen.language;
    else if (chosen.language === "same") draft.plan.language = callLanguage(request);
    const [task] = await query<{ id: string }>("insert into outgoing_tasks (user_id, request, plan) values ($1, $2, $3) returning id", [user.id, request, draft.plan]);
    return task;
  } catch (error) {
    log("Task plan", error);
    return { problem: "The plan could not be written. Please try again." };
  }
}

export async function getTask(user: User, id: string) {
  const [task] = await query("select id, request, plan, status from outgoing_tasks where id = $1 and user_id = $2", [id, user.id]);
  if (!task) return null;
  const sessions = await query("select s.id, s.started_at, e.data->>'status' as status from call_sessions s left join extracted_information e on e.session_id = s.id where s.task_id = $1 and s.user_id = $2 order by s.started_at desc limit 10", [id, user.id]);
  return { ...task, sessions };
}

/** The person has seen the plan and says yes. Every permission is written down, also the ones they did not give. */
export async function approveTask(user: User, id: string, input: unknown) {
  const { plan, wrong } = cleanPlan((input ?? {}) as Record<string, unknown>);
  if (!plan) return { wrong };
  return oneAtATime(LOCK, async (run) => {
    const [task] = await run<{ id: string }>("update outgoing_tasks set plan = $3, status = 'approved', approved_at = now() where id = $1 and user_id = $2 returning id", [id, user.id, plan]);
    if (!task) return GONE;
    for (const action of ACTIONS)
      await run("insert into call_permissions (user_id, task_id, action, decision) values ($1, $2, $3, $4) on conflict (task_id, action) do update set decision = $4, decided_at = now()", [user.id, id, action, plan.allowed.includes(action) ? "allowed" : "ask_first"]);
    return { id };
  });
}

export async function cancelTask(user: User, id: string) {
  await query("update outgoing_tasks set status = 'cancelled' where id = $1 and user_id = $2", [id, user.id]);
  await query("update call_sessions set ended_at = now(), end_reason = 'cancelled' where task_id = $1 and user_id = $2 and ended_at is null", [id, user.id]);
  await forgetTask(user, id);
  return {};
}

/** A cancelled task without calls is of no use to anyone. */
const forgetTask = (user: User, id: string) =>
  query("delete from outgoing_tasks t where id = $1 and user_id = $2 and status = 'cancelled' and not exists (select 1 from call_sessions where task_id = t.id)", [id, user.id]);

// ---- Conversations ----

export async function startSession(user: User, kind: Kind, taskId?: unknown, scene?: string, part?: string, /** Nobody listens, so nothing is voiced. */ alone = false) {
  let context: unknown;
  if (kind === "outgoing") {
    if (!isUuid(taskId)) return GONE;
    const [task] = await query<{ plan: Plan; status: string }>("select plan, status from outgoing_tasks where id = $1 and user_id = $2", [taskId, user.id]);
    if (!task) return GONE;
    if (task.status !== "approved") return { problem: "Check and approve the plan first." };
    // The written permissions decide, not the plan's own copy.
    const allowed = await query<{ action: string }>("select action from call_permissions where task_id = $1 and user_id = $2 and decision = 'allowed'", [taskId, user.id]);
    context = { name: user.first_name, reader: user.language, voice: user.ai_voice ?? "female", ...(scene && { scene, part }), ...(alone && { ring: true }), plan: { ...task.plan, allowed: ACTIONS.filter((action) => allowed.some((row) => row.action === action)) } };
  } else {
    context = { name: user.first_name, reader: user.language, voice: user.ai_voice ?? "female", ...(await settingsFor(user)) };
  }
  const agent = AGENTS[kind];
  const language = agent.language(context);
  const greeting = agent.greeting(context, language);

  const started = await oneAtATime(LOCK, async (run) => {
    const [now] = await run<{ mine: number; everyone: number }>("select count(*) filter (where user_id = $1)::int as mine, count(*)::int as everyone from call_sessions where started_at > now() - interval '1 day'", [user.id]);
    if (now.mine >= PER_DAY || now.everyone >= ALL_PER_DAY) return TOMORROW;
    // One conversation at a time for each person.
    await run("update call_sessions set ended_at = now(), end_reason = coalesce(end_reason, 'left') where user_id = $1 and ended_at is null", [user.id]);
    const [session] = await run<{ id: string }>("insert into call_sessions (user_id, kind, task_id, context, language) values ($1, $2, $3, $4, $5) returning id", [user.id, kind, kind === "outgoing" ? taskId : null, context, language]);
    await run("insert into call_transcripts (session_id, no, speaker, content, language) values ($1, 1, 'ai', $2, $3)", [session.id, greeting, language]);
    return session;
  });
  if ("problem" in started) return started;
  const { result: audio, done } = await noted(async () => (alone ? null : voiced(greeting, agent.voice, language, user.ai_voice ?? undefined)));
  await noteWork(started.id, done);
  return { id: started.id, turn: 0, say: greeting, language, end: false, audio };
}

/** If the voice fails, the words still reach the screen. */
export async function voiced(text: string, voice: string, language: Language, who?: AiVoice, always = false) {
  try {
    return (await speak(text, voice, language, who, always)).toString("base64");
  } catch (error) {
    log("Voice", error);
    return null;
  }
}

function readSound(audio: unknown) {
  if (typeof audio !== "string") return null;
  const sound = Buffer.from(audio, "base64").subarray(0, MOST_SOUND);
  return sound.length >= 6_400 ? sound.subarray(0, sound.length - (sound.length % 2)) : null; // Under 0.2 seconds is only a click.
}

/** What the person said: typed words, sound, or nothing. */
export async function heardIn(input: Record<string, unknown>, language: Language): Promise<Heard> {
  const sound = readSound(input.audio);
  const typed = typeof input.text === "string" ? input.text.trim().slice(0, 1000) : "";
  return typed ? { text: typed } : sound ? listen(sound, language) : { text: input.audio ? "" : null };
}

type Session = { real: boolean; id: string; kind: Kind; context: unknown; language: Language; turn: number; quiet: number; age: number; started_at: string; ended_at: string | null; end_reason: string | null; task_id: string | null };

async function ownSession(user: User, id: string) {
  const [session] = await query<Session>("select interaction_id is not null as real, id, kind, task_id, context, language, turn, quiet, started_at, ended_at, end_reason, extract(epoch from now() - started_at)::int as age from call_sessions where id = $1 and user_id = $2", [id, user.id]);
  return session;
}
const linesOf = (id: string) => query<Said>("select speaker, content, translation, language, cut from call_transcripts where session_id = $1 order by no", [id]);

/** Adds what Sarvam did, so the report can show it. The call matters more than this note. */
const noteWork = (id: string, done: Done[]) =>
  done.length ? query("update call_sessions set context = jsonb_set(context, '{work}', coalesce(context->'work', '[]'::jsonb) || $2::jsonb) where id = $1", [id, JSON.stringify(done)]).catch((error) => log("Work note", error)) : null;

/** One turn, with a note of what Sarvam did. */
export async function takeTurn(user: User, id: string, input: Record<string, unknown>, alone = false) {
  const { result, done } = await noted(() => oneTurn(user, id, input, alone));
  if (!("problem" in result)) await noteWork(id, done);
  return result;
}

/** One turn: ears, language, thoughts, voice. `input` has audio, text, or neither when it was silent. */
async function oneTurn(user: User, id: string, input: Record<string, unknown>, alone: boolean) {
  const session = await ownSession(user, id);
  if (!session) return GONE;
  if (session.ended_at) return { problem: "This conversation is over." };
  if (input.turn !== session.turn) return { problem: "This part was already answered." };
  const agent = AGENTS[session.kind];
  const { voice } = session.context as { voice?: AiVoice }; // The one it started with, also when the choice changes during the call.
  try {
    const heard = await heardIn(input, session.language);
    const said = await linesOf(id);
    const interrupted = input.interrupted === true;
    if (interrupted && said.length) said[said.length - 1].cut = true;
    const today = todayInIndia();
    const next = await nextReply(
      { instructions: agent.instructions(session.context, today), known: agent.known(session.context), said, heard, state: { language: session.language, quiet: session.quiet }, voice, lateIn: session.age > (agent.pace?.last ?? LONGEST), closing: session.age > (agent.pace?.closing ?? LONGEST), unfinished: (lines) => agent.unfinished?.(session.context, lines) ?? null },
      think,
      translate,
    );
    const audio = alone ? null : await voiced(next.ai.content, agent.voice, next.state.language, voice);
    const saved = await oneAtATime(LOCK, async (run) => {
      const [mine] = await run("update call_sessions set turn = turn + 1, language = $3, quiet = $4, end_reason = $5, ended_at = case when $5::text is null then null else now() end where id = $1 and turn = $2 and ended_at is null returning id", [id, session.turn, next.state.language, next.state.quiet, next.end]);
      if (!mine) return false;
      if (interrupted) await run("update call_transcripts set cut = true where session_id = $1 and no = $2", [id, said.length]);
      for (const [i, line] of [next.person, next.ai].filter((line) => !!line).entries())
        await run("insert into call_transcripts (session_id, no, speaker, content, language) values ($1, $2, $3, $4, $5)", [id, said.length + i + 1, line.speaker, line.content, line.language]);
      return true;
    });
    // The person ended or cancelled the call while the assistant was thinking.
    if (!saved) return { problem: "This conversation is over." };
    return { turn: session.turn + 1, heard: next.person?.content ?? null, say: next.ai.content, language: next.state.language, end: !!next.end, audio };
  } catch (error) {
    log("Turn", error);
    return FAILED;
  }
}

/** A call to watch: the plan is ready, and a second AI plays the other person. */
export async function startWatch(user: User, scene: unknown) {
  if (!isScene(scene)) return GONE;
  const plan = scenePlan(scene, todayInIndia(), user.first_name);
  const [task] = await query<{ id: string }>("insert into outgoing_tasks (user_id, request, plan) values ($1, $2, $3) returning id", [user.id, SCENES[scene].request, plan]);
  await approveTask(user, task.id, plan);
  return startSession(user, "outgoing", task.id, scene, SCENES[scene].plays);
}

/** The visitor's own call to watch. They have checked the plan, and a second AI makes up the other side. */
export async function watchTask(user: User, id: string, input: unknown) {
  const approved = await approveTask(user, id, input);
  if (!("id" in approved)) return approved;
  try {
    return await startSession(user, "outgoing", id, OWN, await writePart(cleanPlan(input as Record<string, unknown>).plan!, todayInIndia()));
  } catch (error) {
    log("Other side", error);
    return FAILED;
  }
}

/**
 * The AI does the call by itself while the person does something else. A second AI plays the other side, because no real phone rings yet.
 * `work` runs after the answer is sent. At the end the AI rings the person.
 */
export async function runTask(user: User, id: string, input: unknown): Promise<{ problem: string } | { wrong: unknown } | { id: string; work: () => Promise<void> }> {
  const approved = await approveTask(user, id, input);
  if (!("id" in approved)) return approved as { problem: string } | { wrong: unknown };
  try {
    const started = await startSession(user, "outgoing", id, OWN, await writePart(cleanPlan(input as Record<string, unknown>).plan!, todayInIndia()), true);
    return "problem" in started ? started : { id: started.id, work: () => playOut(user, started.id) };
  } catch (error) {
    log("Other side", error);
    return FAILED;
  }
}

const MOST_TURNS = 24;
async function playOut(user: User, id: string) {
  let slips = 0;
  for (let i = 0; i < MOST_TURNS && slips < 3; i++) {
    const session = await ownSession(user, id);
    if (!session || session.ended_at) break;
    try {
      const { result: line, done } = await noted(async () => otherLine(session, id));
      if (!line) { slips++; continue; }
      const next = await takeTurn(user, id, { turn: session.turn, text: line }, true);
      await noteWork(id, done);
      if ("problem" in next) slips++;
      else if (next.end) break;
    } catch (error) {
      log("Call alone", error);
      slips++;
    }
  }
  // The person is told also when it went wrong, because they are waiting.
  for (let i = 0; i < 3; i++) if (!("problem" in (await finishSession(user, id)))) return;
}

async function otherLine(session: Session, id: string) {
  const talk = (await linesOf(id)).map((line) => ({ role: line.speaker === "ai" ? ("user" as const) : ("assistant" as const), content: line.content }));
  const line = clean(await think(playing((session.context as { part: string }).part), talk));
  return line && mustNotSay(line) !== "secret" ? line : null;
}

/** The next line of the second AI, and what our assistant answers. The assistant hears it like any other person. */
export async function watchTurn(user: User, id: string, input: Record<string, unknown>) {
  const session = await ownSession(user, id);
  const { part } = (session?.context ?? {}) as { part?: string };
  if (!session || !part) return GONE;
  if (session.ended_at) return { problem: "This conversation is over." };
  if (input.turn !== session.turn) return { problem: "This part was already answered." };
  try {
    const { result: line, done } = await noted(() => otherLine(session, id));
    if (!line) return FAILED;
    const [theirs, next] = await Promise.all([noted(() => voiced(line, otherVoice((session.context as { voice?: AiVoice }).voice), session.language, undefined, true)), takeTurn(user, id, { turn: session.turn, text: line })]);
    if ("problem" in next) return next;
    await noteWork(id, [...done, ...theirs.done]);
    return { ...next, theirs: theirs.result };
  } catch (error) {
    log("Watched turn", error);
    return FAILED;
  }
}

const REPORT_PATIENCE = 5000; // how long the report waits for the minutes, counted from the end of the call
/** Ends the conversation and writes its report once. It can be asked again if the first try failed. */
export async function finishSession(user: User, id: string, reason?: unknown) {
  const session = await ownSession(user, id);
  if (!session) return GONE;
  if (!session.ended_at) await query("update call_sessions set ended_at = now(), end_reason = $2 where id = $1 and ended_at is null", [id, reason === "cancelled" ? "cancelled" : "person_ended"]);
  if (!(await query("select 1 from extracted_information where session_id = $1", [id])).length) {
    const said = await linesOf(id);
    const agent = AGENTS[session.kind];
    try {
      const { result: lines, done: meaning } = await noted(async () => (said.some((line) => line.speaker === "person") ? await withMeaning(said, user.language) : said));
      const spoke = lines.some((line) => line.speaker === "person");
      // Both read the same words at the same time. A call from the demo page shows no minutes and has no customer.
      const extra = spoke && !(session.context as { scene?: unknown }).scene ? readMinutes(session, lines) : null;
      const waited = new Promise<"later">((done) => setTimeout(done, REPORT_PATIENCE, "later"));
      const { result: { report, reminders, keepWords }, done } = await noted(async () => (spoke ? agent.report(session.context, lines, todayInIndia()) : { report: agent.nobody(session.context), reminders: [], keepWords: true }));
      await noteWork(id, [...meaning, ...done]);
      // The person is waiting for the report, so slow minutes are saved after it.
      const found = extra && keepWords ? await Promise.race([extra, waited]) : null;
      const keep = (run: typeof query, more: Analysis) => saveMinutes(run, user, session, report.kind === "incoming" && report.spam ? { ...more, lead: null } : more);
      await oneAtATime(LOCK, async (run) => {
        const [first] = await run("insert into extracted_information (session_id, user_id, summary, data) select $1, $2, $3, $4 where exists (select 1 from call_sessions where id = $1) on conflict do nothing returning session_id", [id, user.id, report.summary, report]);
        if (!first) return;
        for (const [i, line] of lines.entries()) if (line.translation) await run("update call_transcripts set translation = $3 where session_id = $1 and no = $2", [id, i + 1, line.translation]);
        for (const { content, due_on } of reminders) await run("insert into follow_up_reminders (user_id, session_id, content, due_on) values ($1, $2, $3, $4)", [user.id, id, content.slice(0, 500), due_on]);
        if (!keepWords) await run("delete from call_transcripts where session_id = $1", [id]);
        else if (found && found !== "later") await keep(run, found);
      });
      // The person was not there, so the AI rings them: after a call it did alone, and after a real call to their AI number.
      const { ring } = session.context as { ring?: boolean };
      if (ring || (session.real && spoke && keepWords && !(report.kind === "incoming" && report.spam) && (await hasPhone(user)))) await ringAbout(user, id);
      if (found === "later") void extra!.then((more) => more && oneAtATime(LOCK, (run) => keep(run, more))).catch((error) => log("Late minutes", error));
    } catch (error) {
      log("Report", error);
      return { problem: "The report could not be written yet. Please try again." };
    }
  }
  return (await getSession(user, id)) ?? GONE;
}

const hasPhone = async (user: User) => (await query("select 1 from ring_keys where user_id = $1 limit 1", [user.id])).length > 0;

/** Reading a price list or menu costs money, so it has its own limit. */
const PAPERS_PER_DAY = 10;
export async function readForReceptionist(user: User, input: unknown): Promise<{ text: string; left_out: boolean } | { problem: string }> {
  const paper = openPaper(input);
  if (!paper) return { problem: "Please choose a PDF, DOCX, TXT, JPG or PNG of up to 4 MB." };
  if (await overLimit(user, "paper", PAPERS_PER_DAY)) return TOMORROW;
  try {
    const text = cleanPaper(typeof paper.text === "string" ? paper.text : await readPaper(paper));
    const safe = withoutSecrets(text).trim();
    return safe ? { text: safe.slice(0, MOST_KNOWLEDGE), left_out: safe !== text || safe.length > MOST_KNOWLEDGE } : { problem: "No text was found. Please try a sharper photo." };
  } catch (error) {
    log("Document", error);
    return { problem: "This could not be read. Please try again, or type the text." };
  }
}

const readMinutes = (session: Session, lines: Said[], patience?: number) => {
  const { name, reader, plan, joined } = session.context as { name: string; reader: Language; plan?: Plan; joined?: boolean };
  return analyse(lines, { name, reader, kind: session.kind, contact: plan?.contact, purpose: plan?.purpose, joined }, todayInIndia(), patience).catch((error) => { log("Minutes", error); return null; });
};

async function saveMinutes(run: typeof query, user: User, session: Session, { minutes, lead }: Analysis) {
  // The person may have deleted the call while its minutes were written. Then nothing of it is kept.
  const [call] = await run<{ lead_id: string | null }>("select lead_id from call_sessions where id = $1 for update", [session.id]);
  if (!call) return;
  // The report names what the person must do. It fills the gap when the minutes missed that.
  if (minutes && !minutes.tasks.some((task) => task.who === "you")) {
    const mine = await run<{ content: string; due_on: string | null }>("select content, to_char(due_on, 'YYYY-MM-DD') as due_on from follow_up_reminders where session_id = $1 order by created_at", [session.id]);
    minutes.tasks.unshift(...mine.map(({ content, due_on }) => ({ text: content, who: "you" as const, due_on })));
  }
  if (minutes) await run("update extracted_information set minutes = $2 where session_id = $1 and minutes is null", [session.id, minutes]);
  const { plan, from } = session.context as { plan?: Plan; from?: string | null };
  if (lead && !call.lead_id) await keepLead(run, user.id, session.id, lead, plan?.phone || from || null);
}

const MINUTES_PER_DAY = 40;
/** For calls from before there were minutes, and when the first try failed. */
export async function writeMinutes(user: User, id: string) {
  const session = await ownSession(user, id);
  if (!session) return GONE;
  const [row] = await query<{ minutes: unknown }>("select minutes from extracted_information where session_id = $1", [id]);
  const said = await linesOf(id);
  if (row && !row.minutes && said.some((line) => line.speaker === "person")) {
    if (await overLimit(user, "minutes", MINUTES_PER_DAY)) return TOMORROW;
    const { reader } = session.context as { reader: Language };
    const found = await withMeaning(said, reader).then((lines) => readMinutes(session, lines)).catch((error) => { log("Minutes", error); return null; });
    if (!found) return { problem: "The minutes could not be written yet. Please try again." };
    await oneAtATime(LOCK, (run) => saveMinutes(run, user, session, found));
    if (!found.minutes) return { problem: "The minutes could not be written yet. Please try again." };
  }
  return (await getSession(user, id)) ?? GONE;
}

export async function getSession(user: User, id: string): Promise<object | null> {
  const [session] = await query(
    `select s.id, s.kind, s.task_id, s.language, s.started_at, s.end_reason, s.ended_at is not null as ended, extract(epoch from s.ended_at - s.started_at)::int as seconds,
            s.context->'plan'->>'contact' as contact, s.context->'plan'->>'phone' as phone, s.context->>'from' as "from", s.interaction_id is not null as real, s.lead_id, s.context->'work' as work, e.data as report, e.minutes
       from call_sessions s left join extracted_information e on e.session_id = s.id where s.id = $1 and s.user_id = $2`,
    [id, user.id],
  );
  if (!session) return null;
  const reminders = await query("select id, content, due_on::text, done_at is not null as done from follow_up_reminders where session_id = $1 and user_id = $2 order by created_at", [id, user.id]);
  // The words of a real call arrive together at the end, so only calls made in the app know when each line was said.
  const lines = await query(
    `select t.speaker, t.content, t.translation, t.language, t.cut, case when s.interaction_id is null then greatest(0, extract(epoch from t.at - s.started_at))::int end as second
       from call_transcripts t join call_sessions s on s.id = t.session_id where t.session_id = $1 order by t.no`,
    [id],
  );
  return { ...session, work: summed(session.work), lines, reminders };
}

export async function deleteSession(user: User, id: string) {
  const [gone] = await query<{ task_id: string | null; lead_id: string | null }>("delete from call_sessions where id = $1 and user_id = $2 returning task_id, lead_id", [id, user.id]);
  // A lead that was only known from this call goes with it.
  if (gone?.lead_id) await query("delete from leads l where id = $1 and user_id = $2 and not exists (select 1 from call_sessions where lead_id = l.id)", [gone.lead_id, user.id]);
  if (gone?.task_id) await forgetTask(user, gone.task_id);
  return {};
}

const MOST_REMINDERS = 20; // for one call
/** A follow-up the person writes themself. */
export async function addReminder(user: User, id: string, input: { content?: unknown; due_on?: unknown }) {
  const content = typeof input.content === "string" ? input.content.replace(/[<>\s]+/g, " ").trim() : "";
  if (content.length < 3 || content.length > 200) return { problem: "Please write the follow-up in 3 to 200 letters." };
  if (secretIn(content)) return { problem: "Please take the code or password out." };
  const due = input.due_on ?? null;
  if (due !== null && !isDay(due)) return { problem: "Please choose a day from today on." };
  const [reminder] = await query(
    `insert into follow_up_reminders (user_id, session_id, content, due_on)
     select $1, s.id, $3, $4::date from call_sessions s where s.id = $2 and s.user_id = $1 and (select count(*) from follow_up_reminders where session_id = s.id) < ${MOST_REMINDERS}
     returning id, content, due_on::text, false as done`,
    [user.id, id, content, due],
  );
  return reminder ?? { problem: "This follow-up could not be added. The call is gone, or it already has many." };
}

/** A real date from today to a year ahead, such as 2026-12-26. */
function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value) && value >= todayInIndia() && time < Date.now() + 366 * 86_400_000;
}

export async function setReminder(user: User, id: string, done: boolean) {
  await query("update follow_up_reminders set done_at = case when $3 then now() end where id = $1 and user_id = $2", [id, user.id, done]);
  return {};
}

/** Everything for the assistants' own page. The two kinds of calls stay apart. */
export async function overview(user: User) {
  const [settings, sessions, tasks, reminders, [counts], [leads], callback] = await Promise.all([
    getSettings(user),
    // Missed means that the AI spoke and nobody answered it.
    query(`select s.id, s.kind, s.task_id, s.started_at, s.context->'plan'->>'contact' as contact, e.summary, e.data->>'urgency' as urgency, e.data->>'status' as status,
        coalesce(e.data->>'caller_name', e.data->>'organization') as caller, coalesce(s.context->'plan'->>'phone', s.context->>'from', e.data->>'caller_phone') as phone,
        coalesce(s.context->'plan'->>'purpose', e.data->>'reason') as about, extract(epoch from s.ended_at - s.started_at)::int as seconds,
        e.session_id is not null and exists (select 1 from call_transcripts where session_id = s.id) and not exists (select 1 from call_transcripts where session_id = s.id and speaker = 'person') as missed
      from call_sessions s left join extracted_information e on e.session_id = s.id where s.user_id = $1 order by s.started_at desc limit 100`, [user.id]),
    query("select t.id, t.request, t.status, t.plan->>'contact' as contact, t.plan->>'when' as \"when\" from outgoing_tasks t where t.user_id = $1 and t.status <> 'cancelled' and not exists (select 1 from call_sessions s where s.task_id = t.id) order by t.created_at desc limit 20", [user.id]),
    query("select id, session_id, content, due_on::text, due_on < $2::date as late from follow_up_reminders where user_id = $1 and done_at is null order by due_on nulls last, created_at desc limit 30", [user.id, todayInIndia()]),
    // Completed means there is a report with something in it.
    query(`select (select count(*)::int from call_sessions where user_id = $1 and kind = 'incoming') as incoming,
      (select count(*)::int from outgoing_tasks where user_id = $1 and status <> 'cancelled') as outgoing,
      (select count(*)::int from call_sessions s join extracted_information e on e.session_id = s.id where s.user_id = $1 and coalesce(e.data->>'status', '') not in ('no_answer', 'not_done')) as completed`, [user.id]),
    query("select count(*)::int as open, count(*) filter (where data->>'interest' = 'hot')::int as hot from leads where user_id = $1 and stage in ('new', 'contacted')", [user.id]),
    waitingCallback(user),
  ]);
  return { settings, sessions, tasks, reminders, counts, leads, callback };
}

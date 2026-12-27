import type { Overview, SessionRow } from "./assistant";

export type TaskState = "scheduled" | "progress" | "completed";
/** One job for the AI Caller: a plan that waits, or its newest call. */
export type TaskRow = { key: string; task: string | null; session: SessionRow | null; title: string; contact: string; when: string | null; state: TaskState; live: boolean };

export const MOST_LINES = 6, LONGEST_LINE = 200, LONGEST_REQUEST = 500; // The same as on the server.
const ASK = "Ask: ";
/** What the call is about and the person's own questions, as one request. The server keeps it in one line. */
export function writeRequest(about: string, questions: string[]) {
  const words = about.replace(/\s+/g, " ").trim();
  if (!questions.length) return words;
  return `${words}${words && !/[.!?।]$/.test(words) ? "." : ""} ${ASK}${questions.map((one, i) => `${i + 1}) ${one}`).join(" ")}`.trim();
}
/** Takes such a request apart again, so the questions stay as the person wrote them. */
export function readRequest(request: string): { about: string; questions: string[] } {
  const at = request.lastIndexOf(`${ASK}1) `);
  if (at < 0) return { about: request, questions: [] };
  const questions: string[] = [];
  let rest = request.slice(at + ASK.length + 3);
  for (let no = 2, next = 0; next >= 0; no++) {
    next = rest.indexOf(` ${no}) `);
    questions.push((next < 0 ? rest : rest.slice(0, next)).trim());
    rest = rest.slice(next + ` ${no}) `.length);
  }
  return { about: request.slice(0, at).trim(), questions: questions.filter(Boolean) };
}
const titled = (request: string) => { const { about, questions } = readRequest(request); return about || questions.join(" ") || request; };

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** The moment behind "Mon, 28 Dec, 10:00 AM". Nothing means now. Null when the words are not that clear, so nobody is rung at a guessed time. */
export function timeOf(when: string, now = new Date()): Date | "now" | null {
  if (!when.trim()) return "now";
  const found = /^\w{3},? (\d{1,2}) ([a-z]{3})[a-z]*,? (\d{1,2}):(\d\d)\s?([ap])m$/i.exec(when.replace(/\s+/g, " ").trim());
  const month = MONTHS.indexOf(found?.[2].toLowerCase() ?? "");
  if (!found || month < 0) return null;
  const at = (year: number) => new Date(year, month, Number(found[1]), (Number(found[3]) % 12) + (found[5].toLowerCase() === "p" ? 12 : 0), Number(found[4]));
  const time = at(now.getFullYear());
  // In December, "2 Jan" is next year.
  return now.getTime() - time.getTime() > 180 * 86_400_000 ? at(now.getFullYear() + 1) : time;
}

const LONGEST = 10 * 60_000; // A call that began earlier than this was left, not ended.

/** Plans that wait come first, then the called ones, newest first. A task that was called again counts once. */
export function taskRows({ tasks, sessions }: Pick<Overview, "tasks" | "sessions">, now = Date.now()): TaskRow[] {
  const seen = new Set<string>();
  const called = sessions.filter((row) => row.kind === "outgoing").flatMap((row): TaskRow[] => {
    const key = row.task_id ?? row.id;
    if (seen.has(key)) return [];
    seen.add(key);
    const live = row.seconds == null && !row.summary && now - Date.parse(row.started_at) < LONGEST;
    return [{ key, task: row.task_id ?? null, session: row, title: row.about ?? row.summary ?? "Call", contact: row.contact ?? "", when: null, state: row.status === "done" ? "completed" : "progress", live }];
  });
  return [...tasks.map((task): TaskRow => ({ key: task.id, task: task.id, session: null, title: titled(task.request), contact: task.contact, when: task.when || null, state: "scheduled", live: false })), ...called];
}

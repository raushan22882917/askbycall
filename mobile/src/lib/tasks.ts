import type { Overview, SessionRow } from "./assistant";

export type TaskState = "scheduled" | "progress" | "completed";
/** One job for the AI Caller: a plan that waits, or its newest call. */
export type TaskRow = { key: string; task: string | null; session: SessionRow | null; title: string; contact: string; when: string | null; state: TaskState; live: boolean };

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
  return [...tasks.map((task): TaskRow => ({ key: task.id, task: task.id, session: null, title: task.request, contact: task.contact, when: task.when || null, state: "scheduled", live: false })), ...called];
}

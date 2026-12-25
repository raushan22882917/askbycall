import assert from "node:assert/strict";
import { test } from "node:test";
import type { SessionRow } from "../src/lib/assistant.ts";
import { taskRows } from "../src/lib/tasks.ts";

const now = Date.parse("2026-12-25T10:00:00Z");
const call = (id: string, more: Partial<SessionRow>): SessionRow => ({ id, kind: "outgoing", started_at: "2026-12-25T09:59:00Z", contact: "Clinic", summary: "x", urgency: null, status: "done", seconds: 30, ...more });

test("each task counts once, in the right state", () => {
  const rows = taskRows({
    tasks: [{ id: "p", request: "Ask the fee", status: "draft", contact: "Lab", when: "" }],
    sessions: [
      call("1", { task_id: "a" }), call("2", { task_id: "a", status: "no_answer" }), // called again, now done
      call("3", { task_id: "b", summary: null, status: null, seconds: null }), // running
      call("4", { task_id: "c", summary: null, status: null, seconds: null, started_at: "2026-12-25T08:00:00Z" }), // left long ago
      call("5", { status: "partly" }), call("6", { kind: "incoming" }),
    ],
  }, now);
  assert.deepEqual(rows.map((row) => [row.key, row.state, row.live]), [["p", "scheduled", false], ["a", "completed", false], ["b", "progress", true], ["c", "progress", false], ["5", "progress", false]]);
  assert.equal(rows[0].when, null);
});

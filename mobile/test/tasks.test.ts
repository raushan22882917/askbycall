import assert from "node:assert/strict";
import { test } from "node:test";
import type { SessionRow } from "../src/lib/assistant.ts";
import { readRequest, taskRows, timeOf, writeRequest } from "../src/lib/tasks.ts";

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

test("the person's own questions come back as they were written", () => {
  for (const [about, questions, kept] of [
    ["Dentist visit", ["What is the fee?", "Is 5 PM free?"], "Dentist visit."], ["", ["Is it ready?"], ""], ["Open on Sunday?", [], "Open on Sunday?"], ["कुर्ता", ["कब मिलेगा?", "Is size 2) there?"], "कुर्ता."],
  ] as [string, string[], string][]) assert.deepEqual(readRequest(writeRequest(about, questions)), { about: kept, questions });
  assert.equal(taskRows({ tasks: [{ id: "p", request: writeRequest("Kurta", ["Ready?"]), status: "draft", contact: "", when: "" }], sessions: [] })[0].title, "Kurta.");
});

test("the chosen time is read, and never guessed", () => {
  const today = new Date(2026, 11, 27, 23, 0);
  assert.equal(timeOf("", today), "now");
  assert.deepEqual(timeOf("Mon, 28 Dec, 10:00 AM", today), new Date(2026, 11, 28, 10, 0));
  assert.deepEqual(timeOf("Sat, 2 Jan, 12:30 PM", today), new Date(2027, 0, 2, 12, 30));
  assert.deepEqual(timeOf("Mon, 28 Dec, 12:05 AM", today), new Date(2026, 11, 28, 0, 5));
  for (const vague of ["tomorrow evening", "after 5 PM", "28 December"]) assert.equal(timeOf(vague, today), null);
});

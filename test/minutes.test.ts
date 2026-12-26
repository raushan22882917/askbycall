import assert from "node:assert/strict";
import { test } from "node:test";
import { phoneKey, proveLead, proveMinutes, type RawLead } from "../src/lib/agents/minutes";
import type { Said } from "../src/lib/agents/types";

const today = "2026-12-25";
const lines: Said[] = [
  { speaker: "ai", content: "Hello, I am an AI assistant.", language: "en" },
  { speaker: "person", content: "I want 50 gift boxes by Monday, my budget is 20000 rupees.", language: "en" },
  { speaker: "ai", content: "Will you pay an advance?", language: "en" },
  { speaker: "person", content: "Maybe, let me check.", language: "en" },
];
const leadOf = (part: Partial<RawLead>) => proveLead({ relation: "customer", line: 2, name: null, phone: null, company: null, wants: "50 gift boxes", budget: "20,000 rupees", timing: null, interest: "hot", next: null, ...part }, lines, today).lead;

test("only what the call proves gets into the minutes", () => {
  const { minutes, dropped } = proveMinutes({ title: "Gift boxes", items: [
    { part: "point", text: "They want 50 gift boxes", line: 2, due: null }, { part: "point", text: "They want 70 gift boxes", line: 2, due: null }, { part: "point", text: "From nowhere", line: 9, due: null },
    { part: "decision", text: "They will pay an advance", line: 4, due: null }, { part: "decision", text: "You will give a discount", line: 1, due: null },
    { part: "your_task", text: "Send a price", line: 2, due: "2026-12-28" }, { part: "their_task", text: "Call again", line: 2, due: "2026-12-30" }, { part: "point", text: "They will call by Monday", line: 2, due: null },
  ] }, lines, today);
  assert.deepEqual(minutes.points, ["They want 50 gift boxes"]);
  assert.deepEqual(minutes.decisions, []);
  assert.deepEqual(minutes.tasks.map((task) => task.due_on), ["2026-12-28", null, "2026-12-28"]);
  const open = (line: number) => proveMinutes({ title: "Gifts", items: [{ part: "open", text: "The advance", line, due: null }] }, lines, today).minutes.open.length;
  assert.equal(open(3), 1); // "Maybe, let me check" is no answer.
  assert.equal(open(1), 0);
  assert.equal(dropped, 5); // The four above, and the budget that is missing.
});

test("a lead needs the other person's own words", () => {
  assert.equal(leadOf({})?.budget, "20,000 rupees");
  assert.equal(leadOf({ line: 1 })?.words, lines[1].content);
  assert.equal(leadOf({ line: 9 }), null);
  assert.equal(leadOf({ line: 4 })?.interest, "warm");
  assert.equal(leadOf({ relation: "seller" }), null);
  assert.equal(leadOf({ line: 0 }), null);
  assert.equal(leadOf({ phone: "9999999999" })?.phone, null);
  assert.equal(leadOf({ budget: "700 rupees" })?.budget, null);
});

test("the same phone number is the same lead", () => {
  assert.equal(phoneKey("+91 00000 12345"), phoneKey("0000012345"));
  assert.equal(phoneKey("112"), null);
  assert.equal(phoneKey(null), null);
});

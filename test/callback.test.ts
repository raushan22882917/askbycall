import assert from "node:assert/strict";
import { test } from "node:test";
import { instructions, knownFacts, opening, settle, type About } from "../src/lib/agents/callback";
import { rightDays } from "../src/lib/agents/check";
import type { OutgoingReport, Said } from "../src/lib/agents/types";

const report: OutgoingReport = { kind: "outgoing", status: "partly", summary: "6 PM is free tomorrow and costs 500 rupees", answers: [], availability: null, when: null, price: "500 rupees", extra: null, agreed: null, next: null, follow_up_date: null, needs_you: null, check: ["price"] };
const about: About = { name: "Asha", reader: "en", contact: "Rao Clinic", played: true, report };
const talk = (...theirs: string[]): Said[] => [{ speaker: "ai", content: "Hello Asha", language: "en" }, ...theirs.flatMap((content): Said[] => [{ speaker: "person", content, language: "en" }, { speaker: "ai", content: "Okay.", language: "en" }])];
const read = { notes: "", wish: "nothing" as const, line: 2, note: "Nothing more", request: null, same: true, due_on: null };

test("the first words say who speaks, that it was a test, and the result", () => {
  const say = opening(about);
  assert.match(say, /AI assistant/);
  assert.match(say, /test call/);
  assert.match(say, /500 rupees\. What would/);
  assert.doesNotMatch(opening({ ...about, played: false }), /test call/);
  assert.match(opening({ ...about, reader: "hi" }), /AI असिस्टेंट.*टेस्ट कॉल/);
});

test("what is not certain is named, and a test is never sold as real", () => {
  assert.match(knownFacts(about), /Not certain: price/);
  assert.match(instructions(about, "2026-12-26"), /nothing real was booked/);
});

test("the answer is shown with the words that were really said", () => {
  assert.equal(settle(read, talk("That is all, thanks"), "2026-12-26").words, "That is all, thanks");
  // The model points at a line of the AI, or at none.
  assert.equal(settle({ ...read, line: 1 }, talk("No", "Bye"), "2026-12-26").words, "Bye");
  assert.equal(settle({ ...read, line: 99 }, talk("No"), "2026-12-26").words, "No");
});

test("a new call needs something to ask, or it becomes a reminder", () => {
  assert.equal(settle({ ...read, wish: "call", request: "Ask Rao Clinic to book 6 PM" }, talk("Book it"), "2026-12-26").wish, "call");
  const none = settle({ ...read, wish: "call", request: "null" }, talk("Call them"), "2026-12-26");
  assert.deepEqual([none.wish, none.request], ["remind", null]);
  assert.equal(settle({ ...read, request: "Call the bank" }, talk("No"), "2026-12-26").request, null);
});

test("the weekday that was said beats a wrong date", () => {
  assert.equal(rightDays("Ask if 7 PM on Monday, 29 December 2026 is possible", "2026-12-26"), "Ask if 7 PM on Monday, 28 December 2026 is possible");
  assert.equal(rightDays("Only Monday, 28 December, at 7 PM", "2026-12-26"), "Only Monday, 28 December, at 7 PM");
  assert.equal(rightDays("Friday, 1 January", "2026-12-26"), "Friday, 1 January");
  assert.equal(rightDays("on Friday 2 January 2027", "2026-12-26"), "on Friday 1 January 2027");
});

test("a reminder gets a day only when one was said", () => {
  assert.equal(settle({ ...read, wish: "remind", due_on: "2026-12-27" }, talk("Remind me tomorrow"), "2026-12-26").due_on, "2026-12-27");
  assert.equal(settle({ ...read, wish: "remind" }, talk("कल याद दिला देना"), "2026-12-26").due_on, "2026-12-27");
  assert.equal(settle({ ...read, wish: "remind", due_on: "2026-12-30" }, talk("Remind me"), "2026-12-26").due_on, null);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { mobileOf, readOutcome, readTime, variablesFor } from "../src/lib/dial";

test("only Indian mobile numbers can be rung", () => {
  for (const good of ["9999900002", "99999 00002", "+91 99999-00002", "099999 00002", "919999900002"]) assert.equal(mobileOf(good), "+919999900002");
  for (const bad of ["112", "100", "1800 123 4567", "+1 999 990 0002", "+9999900002", "5999900002", "", null, "01123456789"]) assert.equal(mobileOf(bad), null, String(bad));
});

test("nobody is rung at night, in the past or far away", () => {
  const now = Date.parse("2026-12-28T06:00:00Z"); // 11:30 AM in India
  const fine = (at: unknown, when = now) => "due" in readTime(at, when);
  assert.ok(fine(null) && fine("2026-12-28T15:29:00Z") && fine("2026-12-29T03:30:00Z"));
  for (const bad of ["2026-12-28T15:30:00Z", "2026-12-29T03:29:00Z", "2026-12-28T05:00:00Z", "2027-03-01T06:00:00Z", "soon", 5]) assert.ok(!fine(bad), String(bad));
  assert.ok(!fine(null, Date.parse("2026-12-27T18:00:00Z")));
});

test("a call that nobody answered has no words", () => {
  const sent = { metadata: { call: "a", key: "k" }, interaction_id: "20261228/x", agent_phone_number: "+919999900001", user_phone_number: "+919999900002", duration: 30, start_datetime: "2026-12-28T06:00:00Z", end_datetime: "2026-12-28T06:00:30Z", interaction_transcript: [{ role: "user", en_text: "Hello" }] };
  assert.equal(readOutcome({ ...sent, connectivity_status: "connected" })?.call?.lines.length, 1);
  assert.equal(readOutcome({ ...sent, connectivity_status: "no_answer", interaction_id: null })?.call, null);
  assert.equal(readOutcome({ ...sent, metadata: null }), null);
});

test("the plan cannot smuggle in variables", () => {
  const found = variablesFor({ contact: "{{x}}", phone: "", purpose: "p", questions: ["a", "b"], language: "hi", when: "", limits: "", share: "", allowed: [] }, "Asha");
  assert.equal(found.contact, "x");
  assert.equal(found.questions, "1. a\n2. b");
  assert.match(found.allowed, /only ask/);
});

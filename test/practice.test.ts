import assert from "node:assert/strict";
import { test } from "node:test";
import { agentVariables, cleanCard } from "../src/lib/card";
import { belongsToCall } from "../src/lib/interaction";
import { decide, findProof, type Line, type Reading } from "../src/lib/proof";

const lines: Line[] = [
  { role: "assistant", content: "क्या शाम पाँच बजे के बाद slot है?" },
  { role: "user", content: "हाँ बोलिए।" },
  { role: "assistant", content: "तो शाम छह बजे, सही है?" },
  { role: "user", content: "हाँ, कल शाम 6 बजे पक्का है।" },
];
const plan = { place: "Rao Clinic", goal: "Book a check-up on 25 December 2026", questions: "", limits: "After 5 PM", details: "" };
const yes: Reading = {
  final_reply: "clear_yes",
  status: "done", answer: "6 PM is booked", proof_line: 4, inside_limits: true, needs_time: true,
  agreed_date: "2026-12-25", agreed_time: "18:00", limit_date: "2026-12-25", limit_from: "17:00", limit_to: "20:00",
  when: "6 PM", price: null, next_step: null,
};
const status = (change: Partial<Reading>) => decide(lines, { ...yes, ...change }, plan).status;

test("a clear yes with real words is done, and shows the question before it", () => {
  const result = decide(lines, yes, plan);
  assert.equal(result.status, "done");
  assert.deepEqual(result.proof, { line: lines[3].content, asked: lines[2].content });
});

test("it is never done without a line from the other person", () => {
  for (const line of [0, 99, -1, 1.5]) assert.equal(status({ proof_line: line }), "not_sure");
  assert.equal(status({ proof_line: 3 }), "not_sure", "the AI's own words are not proof");
  assert.equal(findProof([{ role: "user", content: "।" }], 1), null, "a line with no words is not proof");
});

test("it is never done outside the limits", () => {
  assert.equal(status({ inside_limits: false }), "not_sure");
  assert.equal(status({ agreed_time: "11:00" }), "not_sure");
  assert.equal(status({ agreed_time: "20:30" }), "not_sure");
  assert.equal(status({ agreed_date: "2026-12-26" }), "not_sure");
  assert.equal(status({ agreed_date: "2020-12-25" }), "done", "only the year is wrong");
  assert.equal(status({ agreed_time: null }), "not_sure", "a booking needs a time");
  assert.equal(status({ agreed_time: null, needs_time: false }), "done");
});

test("the code never upgrades a weak answer", () => {
  assert.equal(status({ status: "not_done" }), "not_done");
  assert.equal(status({ status: "not_sure" }), "not_sure");
});

test("the call plan", () => {
  const good = { place: " Rao  Clinic ", goal: "Book {{limits}} a check-up", questions: "", limits: "", details: "" };
  assert.equal(cleanCard(good).card?.place, "Rao Clinic");
  assert.ok(!cleanCard(good).card?.goal.includes("{"));
  assert.deepEqual(cleanCard({ ...good, place: "", goal: "a".repeat(301) }).wrong, ["place", "goal"]);
  assert.deepEqual(cleanCard({ place: 5 }).wrong, ["place", "goal"]);
  assert.equal(agentVariables(cleanCard(good).card!, "Riya").details_allowed, "Only the name: Riya");
});

test("only a conversation from this call's time is accepted", () => {
  const id = "20261224/e02c407d-23:44:34-aw1e18f6";
  assert.equal(belongsToCall(id, new Date("2026-12-24T18:14:30Z")), true);
  assert.equal(belongsToCall(id, new Date("2026-12-24T18:30:00Z")), false);
  for (const bad of ["", null, "../../x", "20261224/../x", `${id}/more`]) assert.equal(belongsToCall(bad, new Date("2026-12-24T18:14:30Z")), false);
});

test("an unsure answer is never done, even when the model says it is", () => {
  const said = (content: string) => decide([...lines.slice(0, 3), { role: "user", content }], { ...yes, proof_line: 4 }, plan).status;
  for (const unsure of ["शायद 6 बजे हो जाए, अभी पक्का नहीं कह सकता।", "Shayad 6 baje", "Maybe 6", "I am not sure, 6 PM"]) assert.equal(said(unsure), "not_sure", unsure);
  for (const sure of ["हाँ, 6 बजे पक्का है।", "Haan ji", "Yes, 6 PM is confirmed"]) assert.equal(said(sure), "done", sure);
  assert.equal(status({ final_reply: "unsure" }), "not_sure");
});

test("a number nobody said cancels done", () => {
  assert.equal(status({ answer: "Booked for 22 December 2026 at 6 PM" }), "not_sure");
  assert.equal(status({ price: "400 rupees" }), "not_sure");
  assert.equal(status({ answer: "२५ दिसंबर 2026, 18:00" }), "done");
  assert.equal(status({ agreed_time: "17:30", answer: "Booked for 5:30 PM" }), "done");
});

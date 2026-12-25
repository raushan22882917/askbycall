import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanHandling, manner, toFindOut, type Handling } from "../src/lib/agents/handling";

const all: Handling = { when: "always", days: [1, 2], from: "09:00", to: "18:00", style: "friendly", collect: ["name", "reason", "time", "number"], reminders: true };

test("only known choices are saved", () => {
  assert.deepEqual(cleanHandling({ ...all, days: [2, 1, 9, "3"], collect: ["number", "name", "otp"], extra: "x" }), { ...all, collect: ["name", "number"] });
  for (const wrong of [null, "always", {}, { ...all, when: "never" }, { ...all, style: "rude" }, { ...all, from: "9" }, { ...all, to: "24:00" }]) assert.equal(cleanHandling(wrong), null);
});

test("a schedule needs a day and two different times", () => {
  assert.equal(cleanHandling({ ...all, when: "schedule", days: [] }), null);
  assert.equal(cleanHandling({ ...all, when: "schedule", to: "09:00" }), null);
  assert.ok(cleanHandling({ ...all, when: "schedule", from: "22:00", to: "06:00" }), "over midnight is fine");
});

test("what is switched off is not asked", () => {
  assert.equal(toFindOut("Asha", all), toFindOut("Asha", null));
  assert.doesNotMatch(toFindOut("Asha", all), /Never ask/);
  const short = toFindOut("Asha", { ...all, collect: ["name", "reason"] });
  assert.doesNotMatch(short, /- A number to call back/);
  assert.match(short, /Never ask for .*callback number/);
  assert.equal(manner(null), manner(all));
  assert.match(manner({ ...all, style: "brief" }), /under 12 words/);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { activeStatus, cleanHandling, manner, rightNow, toFindOut, untilAfter, untilWords, type Handling } from "../src/lib/agents/handling";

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

test("a status for right now ends by itself", () => {
  const now = new Date("2026-12-25T12:00:00Z"); // 5:30 PM in India
  const until = untilAfter(60, now)!;
  assert.equal(until, "2026-12-25T13:00:00.000Z");
  assert.equal(untilAfter(60, new Date("2026-12-25T12:01:09Z")), "2026-12-25T13:05:00.000Z");
  assert.equal(untilAfter(null, now), null);
  for (const wrong of [0, 4, 1.5, "60", 99_999, undefined]) assert.equal(untilAfter(wrong, now), undefined);
  assert.deepEqual(activeStatus({ text: "In a meeting", until }, now), { text: "In a meeting", until });
  assert.equal(activeStatus({ text: "In a meeting", until }, new Date("2026-12-25T13:00:01Z")), null);
  assert.deepEqual(activeStatus({ text: "Driving" }, now), { text: "Driving", until: null });
  for (const nothing of [null, {}, { text: " " }, { text: "x", until: "soon" }]) assert.equal(activeStatus(nothing, now), null);
  assert.equal(untilWords(until, now), "6:30 PM");
  assert.equal(untilWords(untilAfter(720, now)!, now), "5:30 AM on 26 December");
  assert.match(rightNow("Asha", { text: "In a meeting", until }, now), /"In a meeting"\. It holds until 6:30 PM/);
  assert.doesNotMatch(rightNow("Asha", { text: "Driving", until: null }, now), /until|with the time/);
  assert.equal(rightNow("Asha", null), "");
});

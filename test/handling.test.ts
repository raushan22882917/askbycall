import assert from "node:assert/strict";
import { test } from "node:test";
import * as app from "../mobile/src/lib/questions";
import * as server from "../src/lib/agents/questions";
import { activeStatus, cleanHandling, manner, mayTell, PACE, rightNow, toFindOut, untilAfter, untilWords, type Handling } from "../src/lib/agents/handling";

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

test("the app and the server suggest the same questions", () => {
  assert.deepEqual([app.PEOPLE, app.SUGGESTED, app.MOST_QUESTIONS, app.LONGEST_QUESTION], [server.PEOPLE, server.SUGGESTED, server.MOST_QUESTIONS, server.LONGEST_QUESTION]);
  for (const list of Object.values(server.SUGGESTED)) assert.deepEqual(server.cleanQuestions(list), list);
  assert.deepEqual(server.ownQuestions(["Is it urgent?", "Which class?"]), ["Which class?"]);
});

test("each person has their own questions", () => {
  const mine = cleanHandling({ ...all, person: "shop", questions: ["  How many\n do you need? ", "", 5, "Which {colour}?", "How many do you need?"] })!;
  assert.deepEqual(mine.questions, ["How many do you need?", "Which colour ?"]);
  assert.equal(mine.person, "shop");
  assert.equal(cleanHandling({ ...all, person: "king" })!.person, undefined);
  assert.equal(cleanHandling({ ...all, questions: Array.from({ length: 7 }, (_, i) => `Question ${i}?`) }), null);
  assert.equal(cleanHandling({ ...all, questions: ["a".repeat(121)] }), null);
  assert.match(toFindOut("Asha", mine), /ask these too[^]*- How many do you need\?/);
  assert.doesNotMatch(toFindOut("Asha", all), /ask these too/);
});

test("the company is asked only when the person wants it", () => {
  for (const handling of [null, all]) assert.match(toFindOut("Asha", handling), /Do not ask which company/);
  const work = toFindOut("Asha", { ...all, collect: [...all.collect, "company"] });
  assert.match(work, /Which company or place they call from, only if/);
  assert.doesNotMatch(work, /Do not ask which company/);
});

test("a call stays under two minutes", () => {
  for (const handling of [null, all]) assert.match(toFindOut("Asha", handling), /under two minutes/);
  assert.ok(PACE.closing < PACE.last && PACE.last < 120);
});

test("sharing can only be made narrower", () => {
  assert.equal(cleanHandling({ ...all, sharing: "everyone" })!.sharing, undefined);
  for (const trusted of [true, false]) {
    assert.equal(mayTell(null, trusted), true);
    assert.equal(mayTell(all, trusted), true);
    assert.equal(mayTell(cleanHandling({ ...all, sharing: "trusted" }), trusted), trusted);
    assert.equal(mayTell(cleanHandling({ ...all, sharing: "private" }), trusted), false);
  }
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

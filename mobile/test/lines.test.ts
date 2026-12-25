import assert from "node:assert/strict";
import { test } from "node:test";
import { addLine, clock, readProblem, waited, type Line } from "../src/lib/lines.ts";

const you = (content: string): Line => ({ role: "user", content });
const ai = (content: string): Line => ({ role: "assistant", content });

test("growing words replace the shorter ones", () => {
  const lines = [you("ठीक है।"), you("ठीक है, शाम को 6 बजे"), ai("अच्छा"), you("हाँ।"), you("हाँ, पक्का है।"), you("हाँ")].reduce(addLine, [] as Line[]);
  assert.deepEqual(lines, [you("ठीक है, शाम को 6 बजे"), ai("अच्छा"), you("हाँ, पक्का है।")]);
  assert.deepEqual(addLine([you("Hello")], you("Okay")), [you("Hello Okay")]);
});

test("server refusals become messages", () => {
  assert.equal(readProblem({}), null);
  assert.equal(readProblem({ id: "1" }), null);
  assert.equal(readProblem({ problem: "Busy" })?.message, "Busy");
  assert.deepEqual(readProblem({ errors: { email: "Bad" } })?.fields, { email: "Bad" });
  assert.deepEqual(Object.keys(readProblem({ wrong: ["place", "goal"] })!.fields), ["place", "goal"]);
});

test("times", () => {
  assert.equal(clock(0), "0:00");
  assert.equal(clock(65.9), "1:05");
  assert.equal(waited(0), "Today");
  assert.equal(waited(1), "1 day");
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { checkPassword, hashPassword } from "../src/lib/password";
import { cleanEmail, cleanName, cleanRequest, cleanWaitingSince, isUuid, passwordProblem, todayInIndia } from "../src/lib/validate";

test("a password matches only its own hash, and hashes are salted", async () => {
  const [a, b] = await Promise.all([hashPassword("blue mango train"), hashPassword("blue mango train")]);
  assert.notEqual(a, b);
  assert.ok(!a.includes("mango"));
  assert.equal(await checkPassword("blue mango train", a), true);
  assert.equal(await checkPassword("blue mango trains", a), false);
  assert.equal(await checkPassword("blue mango train", undefined), false);
});

test("sign-up fields", () => {
  assert.equal(cleanEmail("  Riya@Example.COM "), "riya@example.com");
  for (const bad of ["", "riya", "riya@", "a b@c.d", null, `${"a".repeat(260)}@x.in`]) assert.equal(cleanEmail(bad), null);
  assert.equal(cleanName("  रिया   शर्मा "), "रिया शर्मा");
  assert.equal(cleanName(" "), null);
  assert.equal(cleanName("a".repeat(41)), null);
  assert.ok(passwordProblem("short"));
  assert.ok(passwordProblem("aaaaaaaaaaaa"));
  assert.equal(passwordProblem("blue mango train"), null);
});

test("tasks", () => {
  assert.equal(cleanRequest(" Clinic   mein appointment "), "Clinic mein appointment");
  assert.equal(cleanRequest("hi"), null);
  assert.equal(cleanRequest("a".repeat(501)), null);
  assert.equal(isUuid("1 or 1=1"), false);
});

test("waiting-since dates", () => {
  const today = "2026-12-25";
  assert.equal(cleanWaitingSince("", today), today);
  assert.equal(cleanWaitingSince("2026-12-19", today), "2026-12-19");
  for (const bad of ["2026-12-26", "2026-02-30", "2020-01-01", "yesterday"]) assert.equal(cleanWaitingSince(bad, today), null);
});

test("the day changes at midnight in India, not in UTC", () => {
  assert.equal(todayInIndia(new Date("2026-12-24T18:29:59Z")), "2026-12-24");
  assert.equal(todayInIndia(new Date("2026-12-24T18:30:00Z")), "2026-12-25");
});

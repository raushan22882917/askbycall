import assert from "node:assert/strict";
import { test } from "node:test";
import { busyWords, cleanBusy, type BusyCalendar } from "../src/lib/agents/busy";

const now = Date.parse("2026-12-27T10:00:00+05:30"); // A Sunday.
const at = (day: number, time: string) => `2026-12-${day}T${time}:00+05:30`;
const link = (times: string[][], permission: "public" | "trusted" = "public", synced = now): BusyCalendar => ({ busy: cleanBusy(times, now)!, permission, synced_at: new Date(synced).toISOString() });

test("busy times are joined, put in order and kept to the coming days", () => {
  assert.deepEqual(cleanBusy([[at(28, "16:00"), at(28, "17:00")], [at(28, "15:00"), at(28, "16:30")]], now), [[Date.parse(at(28, "15:00")), Date.parse(at(28, "17:00"))]]);
  assert.deepEqual(cleanBusy([["2027-03-01T10:00:00Z", "2027-03-01T11:00:00Z"], [at(28, "17:00"), at(28, "16:00")]], now), []);
});

test("anything that is not a list of times is refused", () => {
  for (const wrong of [null, "busy", [["x", "y"]], [[at(28, "15:00")]], [{ title: "Doctor" }], Array(301).fill([at(28, "15:00"), at(28, "16:00")])]) assert.equal(cleanBusy(wrong, now), null);
});

test("the AI hears days and times in India's time", () => {
  const words = busyWords(link([[at(27, "15:00"), at(27, "16:30")], [at(28, "00:00"), at(29, "00:00")], [at(29, "22:00"), at(30, "01:00")], [at(27, "08:00"), at(27, "09:00")]]), false, now);
  assert.match(words, /Sunday 27 December, today: busy 3 PM to 4:30 PM\./);
  assert.match(words, /Monday 28 December, tomorrow: busy all day\./);
  assert.match(words, /Tuesday 29 December: busy 10 PM to midnight\./);
  assert.match(words, /Wednesday 30 December: busy 12 AM to 1 AM\./);
  assert.match(words, /Thursday 31 December: nothing planned\./);
  assert.match(words, /not a promise/);
});

test("a very full day never shows a busy time as free", () => {
  const words = busyWords(link(Array.from({ length: 9 }, (_, i) => [at(28, `${String(8 + i).padStart(2, "0")}:00`), at(28, `${String(8 + i).padStart(2, "0")}:30`)])), false, now);
  assert.match(words, /12 PM to 12:30 PM, 1 PM to 4:30 PM\./);
});

test("only the chosen callers hear it, and never when it is old", () => {
  const times = [[at(28, "15:00"), at(28, "16:00")]];
  assert.equal(busyWords(link(times, "trusted"), false, now), "");
  assert.notEqual(busyWords(link(times, "trusted"), true, now), "");
  assert.equal(busyWords(link(times, "public", now - 4 * 86_400_000), true, now), "");
  assert.equal(busyWords(null, true, now), "");
});

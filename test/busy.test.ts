import assert from "node:assert/strict";
import { test } from "node:test";
import { modeOf, toSend, wordsFor, type CalendarChoice, type CalendarEvent } from "../mobile/src/lib/says";
import { busyWords, cleanBusy, cleanNamed, type BusyCalendar } from "../src/lib/agents/busy";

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

test("event names reach only the people who may hear them, as short labels", () => {
  const calendar: BusyCalendar = { ...link([[at(28, "15:00"), at(28, "16:00")]]), names: "trusted", named: cleanNamed([[at(28, "15:00"), at(28, "16:00"), "Client\n<b>meeting</b>"], [at(28, "17:00"), at(28, "18:00"), "My OTP is 4521"], "x", [at(28, "15:00"), "bad", "y"]], now) };
  assert.deepEqual(calendar.named!.map(([, , words]) => words), ["Client b meeting /b"]);
  assert.match(busyWords(calendar, true, now), /- Monday 28 December, 3 PM to 4 PM: Client b meeting/);
  assert.doesNotMatch(busyWords(calendar, false, now), /Client/);
  assert.match(busyWords(calendar, false, now), /busy 3 PM to 4 PM/);
  assert.match(busyWords({ ...calendar, names: "public" }, false, now), /Client/);
});

test("days that were not read are never called free", () => {
  assert.doesNotMatch(busyWords(link([], "public", now - 2 * 86_400_000), true, now), /Saturday 2 January/);
  const month = { ...link([]), days: 30, busy: cleanBusy([["2027-01-15T15:00:00+05:30", "2027-01-15T16:00:00+05:30"]], now, 30)! };
  assert.match(busyWords(month, true, now), /Friday 15 January: busy 3 PM to 4 PM\.\nEvery other day until Monday 25 January: nothing planned\. Later days are not known\./);
});

const event = (part: Partial<CalendarEvent>): CalendarEvent => ({ id: "1", calendar: "a", title: "Client meeting", place: "Jaipur", from: at(28, "15:00"), to: at(28, "16:00"), whole: false, free: false, private: false, ...part });
const chosen = (part: Partial<CalendarChoice>): CalendarChoice => ({ id: "x", calendars: ["a"], say: "name", events: {}, ...part });

test("the phone sends only what was chosen", () => {
  assert.equal(wordsFor(event({}), chosen({ say: "busy" })), "");
  assert.equal(wordsFor(event({}), chosen({})), "Client meeting");
  assert.equal(wordsFor(event({}), chosen({ say: "place" })), "Client meeting, at Jaipur");
  for (const quiet of [{ title: "Doctor visit" }, { title: "Checkup", place: "City Hospital" }, { private: true }, { title: "" }]) assert.equal(modeOf(event(quiet), chosen({})), "busy");
  assert.equal(wordsFor(event({ title: "Doctor visit" }), chosen({ events: { 1: { mode: "own", words: "Out until 5 PM" } } })), "Out until 5 PM");
  const sent = toSend([event({}), event({ id: "2", calendar: "b" }), event({ id: "3", free: true }), event({ id: "4" })], chosen({ events: { 4: { mode: "hide" } } }), now);
  assert.equal(sent.busy.length, 1);
  assert.deepEqual(sent.named, [[at(28, "15:00"), at(28, "16:00"), "Client meeting"]]);
});

test("a very full calendar is sent for fewer days", () => {
  const many = Array.from({ length: 400 }, (_, i) => event({ id: `${i}`, from: new Date(now + i * 3_600_000).toISOString(), to: new Date(now + (i + 1) * 3_600_000).toISOString() }));
  const { days, busy } = toSend(many, chosen({}), now);
  assert.deepEqual([days, busy.length], [12, 300]);
});

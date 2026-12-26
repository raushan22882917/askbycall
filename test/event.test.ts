import assert from "node:assert/strict";
import test from "node:test";
import { calendarFile, entryFrom, googleLink, reportText } from "../src/lib/event";
import type { IncomingReport, OutgoingReport } from "../src/lib/agents/types";

const out = (when: string | null, more: Partial<OutgoingReport> = {}): OutgoingReport => ({ kind: "outgoing", status: "done", summary: "Booked for 750 rupees; bring papers, please.", answers: [{ question: "Which time?", answer: "10 AM", words: "10 बजे" }], availability: null, when, price: "750 rupees", extra: null, agreed: { action: "book", words: "जी, बुक हो गया है।" }, next: null, follow_up_date: null, needs_you: null, check: [], ...more });
const TODAY = "2026-12-26"; // A Saturday.
const about = { who: "The dentist", test: false };
const at = (when: string | null, more = {}) => { const entry = entryFrom(out(when, more), about, TODAY); return entry && [entry.day, entry.at === null ? null : entry.at / 60]; };

test("the day and time of a report are read from its words", () => {
  for (const [when, wanted] of [
    ["Monday, 28 December 2026 at 10 AM", ["2026-12-28", 10]], ["Sunday, 27 December at 6 PM.", ["2026-12-27", 18]], ["Monday, 28 December at 4:30 PM", ["2026-12-28", 16.5]],
    ["today, 26 December 2026 at 3 PM", ["2026-12-26", 15]], ["Tomorrow at 12 PM", ["2026-12-27", 12]], ["Monday at 12:15 am", ["2026-12-28", 0.25]], ["Day after tomorrow at 9 AM", ["2026-12-28", 9]], ["Friday, 4 PM", ["2027-01-01", 16]], ["5 January at 9 AM", ["2027-01-05", 9]], ["January 5, 2027, 9 AM", ["2027-01-05", 9]],
    ["सोमवार, 28 दिसंबर 2026 को सुबह 10 बजे", ["2026-12-28", 10]], ["२८ दिसंबर को शाम ५:३० बजे", ["2026-12-28", 17.5]], ["कल दोपहर 1 बजे", ["2026-12-27", 13]],
  ] as [string, unknown][]) assert.deepEqual(at(when), wanted, when);
});

test("a time that is not exact becomes a whole day", () => {
  for (const when of ["Sunday, 27 December 2026, after 5 PM", "27 December, 5 to 7 PM", "27 December, 5-7 PM", "27 December between 5 PM and 7 PM", "Sunday, 27 December, in the morning", "27 December at 10 AM or 4 PM", "कल शाम 5 बजे के बाद", "27 December, 10 बजे", "27 दिसंबर रात 12 बजे"]) assert.deepEqual(at(when), ["2026-12-27", null], when);
});

test("no clear day, no entry", () => {
  for (const when of [null, "10 AM", "Soon", "Next Monday at 10 AM", "27 December or 28 December at 5 PM", "31 February at 5 PM", "25 December 2026 at 5 PM", "Price 500 rupees"]) assert.equal(at(when), null, String(when));
  assert.deepEqual(at(null, { follow_up_date: "2026-12-29" }), ["2026-12-29", null]);
  assert.equal(at("28 December at 10 AM", { agreed: { action: "cancel", words: "" } }), null);
});

test("the title never claims a booking that is not proven, and says when it is a test", () => {
  const title = (report: OutgoingReport, more = {}) => entryFrom(report, { ...about, ...more }, TODAY)!;
  assert.equal(title(out("28 December at 10 AM")).title, "Booked: The dentist");
  assert.equal(title(out("28 December at 10 AM", { agreed: null })).title, "Reminder: The dentist");
  assert.match(title(out("28 December at 10 AM", { agreed: null })).notes, /not a confirmed booking/);
  const test = title(out("28 December at 10 AM"), { test: true, played: true });
  assert.equal(test.title, "Test: Booked: The dentist");
  assert.match(test.notes, /Nobody real was asked/);
});

test("a message becomes a reminder, and a scam call does not", () => {
  const message: IncomingReport = { kind: "incoming", summary: "Ravi brings a parcel.", caller_name: "Ravi", caller_phone: null, organization: "BlueDart", reason: null, message: null, when: "6 PM today, 26 December 2026", amount: null, commitment: null, urgency: "normal", follow_up_date: null, actions: [], check: [] };
  assert.deepEqual([entryFrom(message, { who: "Ravi", test: false }, TODAY)?.title, entryFrom(message, { who: "Ravi", test: false }, TODAY)?.at], ["Reminder: Ravi", 18 * 60]);
  assert.equal(entryFrom({ ...message, spam: true }, { who: "Ravi", test: false }, TODAY), null);
  assert.match(reportText(message, { who: "Ravi", test: true }), /Test call[\s\S]*Ravi brings a parcel[\s\S]*From: BlueDart/);
});

test("both calendars get India time", () => {
  const entry = entryFrom(out("Monday, 28 December 2026 at 10 AM"), about, TODAY)!;
  assert.equal(new URL(googleLink(entry)).searchParams.get("dates"), "20261228T043000Z/20261228T050000Z");
  assert.equal(new URL(googleLink({ ...entry, at: null, day: "2026-12-31" })).searchParams.get("dates"), "20261231/20270101");
  const file = calendarFile(entry, "one", new Date("2026-12-26T10:00:00Z"));
  assert.match(file, /DTSTAMP:20261226T100000Z\r\nDTSTART:20261228T043000Z\r\nDTEND:20261228T050000Z\r\n/);
  assert.match(calendarFile({ ...entry, at: null }, "one"), /DTSTART;VALUE=DATE:20261228\r\nDTEND;VALUE=DATE:20261229\r\n/);
  const hindi = calendarFile({ ...entry, notes: "सोमवार सुबह दस बजे, ".repeat(20) + "\nend" }, "one");
  for (const line of hindi.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75);
  assert.ok(hindi.replace(/\r\n /g, "").includes("सोमवार सुबह दस बजे\\, ".repeat(20) + "\\nend"));
});

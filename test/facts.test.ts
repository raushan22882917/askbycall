import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { deflateRawSync } from "node:zlib";
import { CATEGORIES, intoBoxes, MOST_FACT, suggest, toldTo, trueFacts } from "../src/lib/agents/facts";
import { asAnswer, asNote, boxesFor, FORM, hears, joined, LONGEST_ANSWER, TALK } from "../src/lib/agents/form";
import { cleanPaper, openPaper } from "../src/lib/agents/paper";

const fact = (content: string, permission: "public" | "trusted" | "private" | "ask", verification: "pending" | "verified" | "rejected" = "verified", category: "answers" | "calls" = "answers") => ({ category, content, permission, verification });

test("a stranger hears only approved public notes, a trusted contact a little more, and private notes never reach the AI", () => {
  const all = [fact("Open 10 to 8", "public"), fact("Free after 6", "trusted"), fact("In hospital", "private"), fact("New job", "ask"), fact("Not checked", "public", "pending"), fact("Wrong", "public", "rejected"), fact("Ask the bill number", "public", "verified", "calls")];
  assert.deepEqual(toldTo(all, false), { knowledge: "Open 10 to 8", wishes: "Ask the bill number" });
  assert.deepEqual(toldTo(all, true), { knowledge: "Open 10 to 8\nFree after 6", wishes: "Ask the bill number" });
});

test("a note with a new number, a code or an unknown category is left out", () => {
  const { kept, left_out } = trueFacts([{ category: "answers", content: "Blouse is 450 rupees" }, { category: "answers", content: "Blouse is 500 rupees" }, { category: "gossip", content: "x" }, { category: "answers", content: "My OTP is 4521" }], "Blouse ४५० rupees, OTP 4521");
  assert.deepEqual(kept.map(({ content }) => content), ["Blouse is 450 rupees"]);
  assert.ok(left_out);
});

test("one note in two categories is kept once, with the stricter permission", () => {
  const { kept, left_out } = trueFacts([{ category: "profile", content: "Busy 9 to 5" }, { category: "schedule", content: "busy 9 to 5." }], "busy 9 to 5");
  assert.deepEqual(kept.map(({ category }) => category), ["schedule"]);
  assert.ok(!left_out);
});

test("people, safety and health notes are suggested as private", () => {
  assert.equal(suggest("people", "My sister is Meena"), "private");
  assert.equal(suggest("answers", "I am in hospital this week"), "private");
  assert.equal(suggest("answers", "Shop opens at 10"), "public");
});

test("a Word file and a text file are read without help, other files are refused", () => {
  const xml = deflateRawSync(Buffer.from("<w:p><w:t>Open 10 AM &amp; later</w:t></w:p><w:p><w:t>Closed Sunday</w:t></w:p>")), name = Buffer.from("word/document.xml");
  const head = Buffer.alloc(30); head.writeUInt32LE(0x04034b50); head.writeUInt16LE(8, 8); head.writeUInt16LE(name.length, 26);
  const list = Buffer.alloc(46); list.writeUInt32LE(0x02014b50); list.writeUInt16LE(8, 10); list.writeUInt32LE(xml.length, 20); list.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(1, 10); end.writeUInt32LE(30 + name.length + xml.length, 16);
  const word = Buffer.concat([head, name, xml, list, name, end]);
  assert.equal(cleanPaper(openPaper(word.toString("base64"))!.text!), "Open 10 AM & later\nClosed Sunday");
  assert.equal(openPaper(Buffer.from("नमस्ते, दुकान 10 बजे").toString("base64"))!.text, "नमस्ते, दुकान 10 बजे");
  assert.equal(openPaper(Buffer.from([1, 2, 0, 200, 255]).toString("base64")), null);
  assert.equal(openPaper(Buffer.concat([Buffer.from("PK\x03\x04"), Buffer.alloc(40)]).toString("base64")), null);
});

test("a note only uses the words of the person", () => {
  const keep = (content: string, text: string) => trueFacts([{ category: "answers", content }], text).kept.length;
  assert.equal(keep("My name is John Doe, I speak English", "In an emergency, call my family first"), 0);
  assert.equal(keep("Ask what the profile is about", "Ask what the call is about"), 0);
  assert.equal(keep("Ask what the calls are about.", "Ask what the call is about"), 1);
  assert.equal(keep("I speak Hindi", "We are closed on Sunday and I speak Hindi"), 1);
  assert.equal(keep("मैं शाम 6 बजे के बाद फ्री हूँ", "मैं शाम 6 बजे के बाद फ्री हूँ और घर पर हूँ"), 1);
  assert.equal(keep("मैं दिल्ली में हूँ", "मैं शाम को फ्री हूँ"), 0);
});

test("the form is the same in the app and on the server, and every box gives one clear note", () => {
  assert.equal(readFileSync("mobile/src/lib/form.ts", "utf8"), readFileSync("src/lib/agents/form.ts", "utf8"));
  assert.equal(new Set(FORM.map(({ key }) => key)).size, FORM.length);
  for (const box of FORM) {
    assert.ok(asNote(box, "x".repeat(LONGEST_ANSWER)).length <= MOST_FACT);
    assert.equal(asAnswer(box, asNote(box, "10 to 8: always")), "10 to 8: always");
  }
  for (const who of ["personal", "business", "student", "shop", "other", undefined] as const)
    for (const category of CATEGORIES) assert.ok(boxesFor(who, category).length >= 2, `${who} ${category}`);
});

test("the form suggests private for people, safety, health and home, and never asks a student for prices", () => {
  const box = (key: string) => FORM.find((one) => one.key === key)!;
  assert.equal(hears(box("family"), "Rahul is my brother"), "private");
  assert.equal(hears(box("contact"), "My brother"), "private");
  assert.equal(hears(box("free"), "After 6 PM"), "trusted");
  assert.equal(hears(box("busy"), "In hospital until Friday"), "private");
  assert.equal(hears(box("prices"), "450 rupees"), "public");
  assert.ok(!boxesFor("student", "answers").some(({ key }) => key === "prices"));
});

test("speech fills only the boxes with the person's own words, and never writes over an answer", () => {
  const boxes = boxesFor("shop", "profile").concat(boxesFor("shop", "answers"));
  const said = "I have a tailor shop in Jaipur, blouse is 450 rupees and suit is 900 rupees";
  const { filled, left_out } = intoBoxes([{ box: "shop", answer: "tailor shop" }, { box: "city", answer: "Jaipur" }, { box: "prices", answer: "blouse is 450 rupees" }, { box: "prices", answer: "suit is 900 rupees" }, { box: "hours", answer: "10 AM to 8 PM" }, { box: "languages", answer: "Hindi" }, { box: "other", answer: "tailor" }], boxes, said);
  assert.deepEqual(filled, { shop: "tailor shop", city: "Jaipur", prices: "blouse is 450 rupees, suit is 900 rupees" });
  assert.ok(left_out);
  assert.equal(joined("After 6 PM", "after 6 pm"), "After 6 PM");
  assert.equal(joined("", "Jaipur"), "Jaipur");
  assert.equal(joined("x".repeat(LONGEST_ANSWER), "more"), "x".repeat(LONGEST_ANSWER));
  assert.ok(Object.values(TALK).every((asks) => asks.length === 3 && asks.every((one) => one.endsWith("?"))));
});

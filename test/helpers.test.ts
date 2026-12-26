import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { INCOMING, isSpam, judge, sureOf } from "../src/lib/agents/judge";
import { finishReport } from "../src/lib/agents/outgoing";
import { cleanPaper, openPaper } from "../src/lib/agents/paper";
import { dictate, think } from "../src/lib/agents/speech";
import type { OutgoingContext, Said } from "../src/lib/agents/types";
import { cleanSteps } from "../src/lib/planner";
import { BACKUP } from "../src/lib/sarvam";

process.env.SARVAM_API_KEY = "test";
const real = globalThis.fetch;
afterEach(() => { globalThis.fetch = real; });
const answers = (reply: (body: string) => Response | Promise<Response>) => { globalThis.fetch = (async (_: string, init?: RequestInit) => reply(typeof init?.body === "string" ? init.body : "")) as typeof fetch; };

test("the second opinion reads the wanted answer, and is silent when Prism is down or odd", async () => {
  answers(() => Response.json({ answers: { spam: { choice: "unwanted", probabilities: { unwanted: 0.95 } }, danger: { noul: 0.02 } } }));
  assert.deepEqual(await judge("OTHER: You won a car", INCOMING), { spam: 0.95, danger: 0.02 });
  answers(() => Response.json({ answers: { sure: { noul: "yes" } } }));
  assert.equal(await judge("OTHER: Yes", sureOf("book")), null);
  answers(() => new Response("", { status: 503 }));
  assert.equal(await judge("OTHER: Yes", sureOf("book")), null);
});

test("only a nearly sure guess is spam, and never when someone may be hurt", () => {
  assert.equal(isSpam({ spam: 0.95, danger: 0.02 }), true);
  assert.equal(isSpam({ spam: 0.7, danger: 0.02 }), false);
  assert.equal(isSpam({ spam: 0.95, danger: 0.9 }), false);
  assert.equal(isSpam(null), false);
});

test("a booking the second reader doubts is not a booking", () => {
  const lines: Said[] = [{ speaker: "ai", content: "Please book 6 PM tomorrow.", language: "en" }, { speaker: "person", content: "Yes, 6 PM is done.", language: "en" }];
  const context = { name: "Asha", reader: "en", plan: { contact: "Clinic", phone: "", purpose: "Book a check-up", questions: ["Is 6 PM free?"], language: "en", when: "", limits: "", share: "", allowed: ["book"] } } as OutgoingContext;
  const read = { notes: "", summary: "Booked for 6 PM.", availability: null, when: null, price: null, extra: null, agreed: "book", agreed_line: 2, outside: null, next: null, follow_up_date: null, refuses_line: 0, answer_1: "Yes, 6 PM.", line_1: 2 } as Parameters<typeof finishReport>[1];
  assert.deepEqual(finishReport(context, read, lines, "2026-12-26", 0.97).report.agreed, { action: "book", words: "Yes, 6 PM is done.", sure: 97 });
  assert.equal(finishReport(context, read, lines, "2026-12-26").report.agreed?.sure, undefined);
  const doubted = finishReport(context, read, lines, "2026-12-26", 0.2).report;
  assert.equal(doubted.agreed, null);
  assert.equal(doubted.status, "partly");
  assert.match(doubted.summary, /not certain that anything was booked/);
});

test("the backup model answers when 105B is busy", async () => {
  const asked: string[] = [];
  answers((body) => { const { model } = JSON.parse(body); asked.push(model); return model === BACKUP ? Response.json({ choices: [{ message: { content: "Hello." } }] }) : new Response("", { status: 503 }); });
  assert.equal(await think("Rules.", []), "Hello.");
  assert.deepEqual(asked, ["sarvam-105b-conversations", "sarvam-105b-conversations", BACKUP]);
});

test("Dictate: takes the tidy text, or the plain words", async () => {
  answers(() => Response.json({ transcript: "um call Rao", text: "Call Rao." }));
  assert.equal(await dictate(Buffer.alloc(2)), "Call Rao.");
  answers(() => Response.json({ transcript: "call Rao", text: null }));
  assert.equal(await dictate(Buffer.alloc(2)), "call Rao");
});

test("a file is known by its first bytes, not by its name", () => {
  assert.equal(openPaper(Buffer.from("%PDF-1.7").toString("base64"))?.type, "application/pdf");
  for (const wrong of [undefined, "", "not base64!", Buffer.from("<svg>").toString("base64"), Buffer.from("MZ\x90\0\x03\0program", "latin1").toString("base64")]) assert.equal(openPaper(wrong), null);
});

test("tables become plain lines", () => {
  assert.equal(cleanPaper("# Asha Tailors\n| Work | Price |\n| --- | --- |\n| Blouse | ₹450 |"), "Asha Tailors\nWork, Price\nBlouse, ₹450");
  assert.equal(cleanPaper("<table><tr><th>Work</th><th>Price</th></tr><tr><td>Kurta &amp; pants</td><td>₹600</td></tr></table>"), "Work, Price\nKurta & pants, ₹600");
});

test("the day plan holds only real items, once, without made-up numbers", () => {
  const items = [{ key: "r1", text: "Keep 200 rupees ready", detail: "due today", href: "/a" }, { key: "t1", text: "Call the dentist", detail: "call put off for 9 days", href: "/b" }];
  const steps = cleanSteps({ first: [{ key: "t1", why: "It has waited 9 days.", start: "Pay 500 rupees." }, { key: "t1", why: "", start: "" }, { key: "x9", why: "", start: "" }, { key: "r1", why: "Due today.", start: "Put the money by the door." }] }, items, "2026-12-26");
  assert.deepEqual(steps, [{ text: "Call the dentist", href: "/b", why: "It has waited 9 days.", start: "" }, { text: "Keep 200 rupees ready", href: "/a", why: "Due today.", start: "Put the money by the door." }]);
  assert.deepEqual(cleanSteps(null, items, "2026-12-26"), []);
});

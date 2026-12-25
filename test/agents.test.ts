import assert from "node:assert/strict";
import { test } from "node:test";
import { careful, fixNumbers, futureDate, madeUpNumber, orNull, refusesNotes, saidDays } from "../src/lib/agents/check";
import { nextReply, type Heard } from "../src/lib/agents/engine";
import { followLanguage, LANGUAGES, writtenIn } from "../src/lib/agents/language";
import { cleanPlan, finishReport } from "../src/lib/agents/outgoing";
import type { OutgoingContext, Plan, Said } from "../src/lib/agents/types";

const hello: Said = { speaker: "ai", content: "Hello! I'm the AI assistant for Asha.", language: "en" };
const turn = (heard: Heard, answers: string[], more: { said?: Said[]; quiet?: number; lateIn?: boolean; known?: string } = {}) => {
  const asked: string[] = [];
  return nextReply({ instructions: "Rules.", known: more.known ?? "", said: more.said ?? [hello], heard, state: { language: "en", quiet: more.quiet ?? 0 }, lateIn: more.lateIn },
    async (system) => (asked.push(system), answers[Math.min(asked.length, answers.length) - 1])).then((reply) => ({ ...reply, asked }));
};

test("silence: asks twice, then ends without the model", async () => {
  const first = await turn({ text: null }, []);
  assert.equal(first.ai.content, LANGUAGES.en.still);
  assert.equal(first.person, null);
  assert.equal((await turn({ text: "" }, [], { quiet: 1 })).ai.content, LANGUAGES.en.unclear);
  assert.equal((await turn({ text: null }, [], { quiet: 2 })).end, "no_answer");
  assert.equal((await turn({ text: null }, [], { quiet: 2, said: [hello, { speaker: "person", content: "Hi", language: "en" }] })).end, "went_silent");
});

test("follows the language of the other person, but not for one short word", async () => {
  const reply = await turn({ text: "जी मुझे हिंदी में बात करनी है", heard: "hi-IN", sure: 0.99 }, ["ठीक है, बताइए।"]);
  assert.equal(reply.state.language, "hi");
  assert.match(reply.asked[0], /reply in Hindi/);
  assert.equal(followLanguage("en", "हाँ", "hi-IN", 1), "en");
  assert.equal(followLanguage("en", "one two three four", "ta-IN", 1), "en");
  assert.equal(followLanguage("hi", "I would like English please", "en-IN", 0.3), "hi");
  assert.equal(writtenIn("Blue Dart से parcel आएगा"), "hi");
});

test("never says a number that nobody said", async () => {
  const fixed = await turn({ text: "It costs 500 rupees" }, ["So it is 700 rupees?", "So it is 500 rupees?"]);
  assert.equal(fixed.ai.content, "So it is 500 rupees?");
  const twice = await turn({ text: "It costs 500 rupees" }, ["So it is 700 rupees. [END]"]);
  assert.equal(twice.ai.content, LANGUAGES.en.unsure);
  assert.equal(twice.end, null);
});

test("ends on a goodbye, on time, and never on a question", async () => {
  const bye = await turn({ text: "Yes, that is all" }, ["Thank you, goodbye. [END]"]);
  assert.deepEqual([bye.ai.content, bye.end], ["Thank you, goodbye.", "finished"]);
  assert.equal((await turn({ text: "Tell them to call" }, ["Anything else? [END]"])).end, null);
  assert.deepEqual(await turn({ text: "Never call me again" }, ["[END]"]).then((r) => [r.ai.content, r.end]), [LANGUAGES.en.over, "finished"]);
  assert.equal((await turn({ text: "And one more thing" }, ["Goodbye."], { lateIn: true })).end, "time_up");
});

test("spoken words only, without notes or markers", async () => {
  assert.equal((await turn({ text: "Hi there" }, ["AI: **Hello** [smiles] who is calling?"])).ai.content, "Hello who is calling?");
});

test("numbers count when said as words, in 12 or 24 hours, or with commas", () => {
  assert.equal(madeUpNumber("6 बजे", "शाम छह बजे"), false);
  assert.equal(madeUpNumber("18:30", "6:30 in the evening"), false);
  assert.equal(madeUpNumber("1,500 rupees", "पंद्रह सौ नहीं, 1500 रुपये"), false);
  assert.equal(madeUpNumber("500 रुपये", "पाँच सौ रुपये"), false);
  assert.equal(madeUpNumber("26 December 2026", "Saturday, 26 December 2026"), false);
  assert.equal(madeUpNumber("Pay 900", "Pay 850"), true);
});

test("puts back one changed digit, only when it is clear which number was meant", () => {
  assert.equal(fixNumbers("Call 080 4967 1234", "on 080 4567 1234"), "Call 080 4567 1234");
  assert.equal(fixNumbers("Call 5555", "4567 or 1234"), "Call 5555");
  assert.equal(fixNumbers(null, "4567"), null);
});

test("dates must be named in the call", () => {
  const today = "2026-12-25"; // a Friday
  assert.deepEqual(saidDays("kal shaam ko aana", today), ["2026-12-26"]);
  assert.deepEqual(saidDays("सोमवार को आइए", today), ["2026-12-28"]);
  assert.deepEqual(saidDays("It takes 4 days", today), ["2026-12-29"]);
  assert.deepEqual(saidDays("No idea when", today), []);
  assert.equal(futureDate("2026-12-28", today, "on Monday"), "2026-12-28");
  assert.equal(futureDate("2026-12-31", today, "31 दिसंबर को"), "2026-12-31");
  assert.equal(futureDate("2026-12-27", today, "in 4 days"), null);
  assert.equal(futureDate("2026-12-20", today, "20 December"), null);
  assert.equal(futureDate("2027-02-30", today, "30"), null);
});

test("a message is dropped only when the caller really refuses notes", () => {
  assert.equal(refusesNotes("मेरी बात कहीं मत लिखना"), true);
  assert.equal(refusesNotes("Please do not record this"), true);
  assert.equal(refusesNotes("Please confirm by phone"), false);
  assert.equal(refusesNotes(null), false);
});

test("empty words from the model become nothing", () => {
  for (const text of ["", " ", "null", "None", "N/A", "Not mentioned.", "नहीं बताया गया"]) assert.equal(orNull(text), null);
  assert.equal(orNull("No parking on Monday"), "No parking on Monday");
});

test("keeps the answer with the fewest mistakes", async () => {
  const answers = [3, 1, 2];
  assert.equal(await careful(async () => answers.shift()!, (n) => n), 1);
});

const plan = (allowed: Plan["allowed"]): OutgoingContext => ({
  name: "Asha", reader: "en",
  plan: { contact: "the clinic", phone: "", purpose: "Asha wants a check-up tomorrow after 5 PM", questions: ["What is the fee?", "Which time is free?"], language: "en", when: "", limits: "", share: "Name: Asha", allowed },
});
const clinic: Said[] = (["Hello", "Yes, the clinic", "What is the fee?", "It is 600 rupees", "Which time is free?", "5:30 is free, I have booked it for you", "Is that right?", "Maybe, let me check"] as const)
  .map((content, i) => ({ speaker: i % 2 ? "person" : "ai", content, language: "en" }));
const read = { notes: "", refuses_line: 0, answer_1: "600 rupees", line_1: 4, answer_2: "5:30 PM", line_2: 6, availability: "5:30 PM", when: "5:30 PM", price: "600 rupees", extra: null, agreed: "book", agreed_line: 6, outside: null, next: null, follow_up_date: "2026-12-26", summary: "Your check-up is booked for 5:30 PM." } as const;
const finish = (allowed: Plan["allowed"], change: object = {}) => finishReport(plan(allowed), { ...read, ...change } as Parameters<typeof finishReport>[1], clinic, "2026-12-25").report;

test("a booking counts only with permission and with their own clear words", () => {
  assert.deepEqual(finish(["book"]).agreed, { action: "book", words: clinic[5].content });
  assert.equal(finish(["book"]).status, "done");
  for (const report of [finish([]), finish(["cancel"]), finish(["book"], { agreed_line: 0 }), finish(["book"], { agreed_line: 5 }), finish(["book"], { agreed_line: 8 })]) {
    assert.equal(report.agreed, null);
    assert.equal(report.status, "partly");
    assert.match(report.summary, /nothing was booked/);
  }
});

test("answers need a line from the other person, and strange numbers are marked", () => {
  const report = finish([], { agreed: "nothing", line_1: 3, price: "900 rupees", summary: "The fee is known." });
  assert.equal(report.answers[0].answer, null);
  assert.equal(report.status, "partly");
  assert.deepEqual(report.check, ["price"]);
  assert.deepEqual(finish([], { agreed: "nothing", answer_1: "Cannot tell yet, it depends on the work" }).answers[0], { question: "What is the fee?", answer: null, words: clinic[3].content });
  assert.equal(finish([], { agreed: "nothing", answer_1: null, answer_2: "unknown" }).status, "not_done");
});

test("a plan never carries a permission that does not exist", () => {
  const { plan: clean, wrong } = cleanPlan({ contact: " the  shop ", purpose: "Ask", questions: ["Price?", "", 5], allowed: ["book", "pay", "share_otp"], phone: "" });
  assert.deepEqual([wrong, clean?.allowed, clean?.questions, clean?.contact], [[], ["book"], ["Price?"], "the shop"]);
  assert.deepEqual(cleanPlan({ contact: "x", questions: [], phone: "abc" }).wrong, ["purpose", "questions", "phone"]);
});

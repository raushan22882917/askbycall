import { rightYears } from "../src/lib/agents/check";
import assert from "node:assert/strict";
import { test } from "node:test";
import { broken, careful, doneLine, fixNumbers, fixPhones, futureDate, madeUpNumber, noAnswer, orNull, plainlyRefuses, refusesNotes, saidDays } from "../src/lib/agents/check";
import { nextReply, type Heard, saysBye } from "../src/lib/agents/engine";
import { followLanguage, LANGUAGES, languages, speaksAs, words, writtenIn } from "../src/lib/agents/language";
import { noted, summed, timed } from "../src/lib/agents/work";
import { callLanguage, cleanPlan, collected, copied, settled, hindiInEnglish, inRupees, falseYes, fillMissed, finishReport, mixedUp, namedLanguage, onlyAName, otherDay, reallySaid, realLimits, outgoing } from "../src/lib/agents/outgoing";
import { translateLines, withMeaning } from "../src/lib/agents/translate";
import type { OutgoingContext, Plan, Said } from "../src/lib/agents/types";

const hello: Said = { speaker: "ai", content: "Hello! I'm the AI assistant for Asha.", language: "en" };
const turn = (heard: Heard, answers: string[], more: { said?: Said[]; quiet?: number; lateIn?: boolean; closing?: boolean; known?: string } = {}) => {
  const asked: string[] = [];
  return nextReply({ instructions: "Rules.", known: more.known ?? "", said: more.said ?? [hello], heard, state: { language: "en", quiet: more.quiet ?? 0 }, lateIn: more.lateIn, closing: more.closing },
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
  assert.equal(followLanguage("en", "one two three four", "as-IN", 1), "en");
  assert.equal(followLanguage("hi", "I would like English please", "en-IN", 0.3), "hi");
  assert.equal(writtenIn("Blue Dart से parcel आएगा"), "hi");
});

test("every language has its own words, voice code and letters", () => {
  assert.equal(languages.length, 11);
  assert.equal(new Set(languages.map((key) => LANGUAGES[key].speech)).size, 11);
  for (const key of languages) {
    const { answer, call, still, silent, unclear, unsure, over } = LANGUAGES[key];
    for (const sentence of [answer("Asha"), call("Asha"), still, silent, unclear, unsure, over]) assert.equal(writtenIn(sentence, key), key, sentence);
    for (const greeting of [answer("Asha"), call("Asha")]) assert.match(greeting, /AI/);
  }
});

test("tells Marathi from Hindi, and follows into a new language", () => {
  assert.equal(writtenIn("मला उद्या यायचे आहे"), "mr");
  assert.equal(writtenIn("मुझे कल आना है", "mr"), "hi");
  assert.equal(writtenIn("ठीक", "mr"), "mr");
  assert.equal(writtenIn("AC விலை 500 ரூபாய்"), "ta");
  assert.equal(followLanguage("hi", "12 ਵਜੇ ਦਾ", "pa-IN", 1), "hi");
  assert.equal(followLanguage("hi", "ਕੱਲ੍ਹ ਸ਼ਾਮ ਨੂੰ ਛੇ ਵਜੇ ਆ ਜਾਓ ਜੀ", "pa-IN", 1), "pa");
  assert.equal(followLanguage("hi", "நான் நாளை மாலை வருகிறேன்", "ta-IN", 1), "ta");
});

test("numbers said as words in other languages are read through their English", async () => {
  const tamil: Said = { speaker: "ai", content: "வணக்கம்!", language: "ta" };
  const reply = (english: string) => nextReply({ instructions: "", known: "", said: [tamil], heard: { text: "மாலை ஐந்தரை மணிக்கு வாருங்கள்", heard: "ta-IN" }, state: { language: "ta", quiet: 0 } }, async () => "மாலை 5:30 மணி, சரியா?", async () => english);
  assert.equal((await reply("Come at five thirty in the evening")).ai.content, "மாலை 5:30 மணி, சரியா?");
  assert.equal((await reply("Come in the evening")).ai.content, LANGUAGES.ta.unsure);
  assert.equal(madeUpNumber("5 and 30", "৫টা ৩০"), false);
});

test("lines are translated together, and one by one when the rows do not match", async () => {
  const asked: string[] = [];
  const send = async (text: string, _: string, to: string) => (asked.push(text), text.includes("join") && text.includes("\n") ? "all in one row" : text.split("\n").map((row) => `${to}:${row}`).join("\n"));
  assert.deepEqual(await translateLines(["a", "b\nc"], "ta", "en", send), ["en:a", "en:b c"]);
  assert.equal(asked.length, 1);
  assert.deepEqual(await translateLines(["join", "b"], "ta", "en", send), ["en:join", "en:b"]);
  const [tamil, english, hindi] = await withMeaning([{ speaker: "person", content: "சரி, நன்றி", language: "ta" }, { speaker: "ai", content: "Thank you", language: "en" }, { speaker: "ai", content: "धन्यवाद है", language: "hi" }], "hi", send);
  assert.deepEqual([tamil.english, tamil.translation], ["en:சரி, நன்றி", "hi:சரி, நன்றி"]);
  assert.deepEqual([english.english, english.translation, hindi.translation], [undefined, "hi:Thank you", undefined]);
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
  assert.equal((await turn({ text: "And one more thing" }, ["I will tell Asha. What is your number? [END]"], { lateIn: true })).ai.content, "I have to end the call now. Thank you for your time.");
});

test("a reply that leaves it open is not an answer", () => {
  for (const open of ["The fee will be decided after seeing the work.", "It is not confirmed yet.", "It depends on the parts"]) assert.ok(noAnswer(open), open);
  for (const answer of ["11 AM tomorrow", "It costs 500 rupees after the discount", "Yes, it is confirmed for 6 PM", "The kurta is not ready yet"]) assert.ok(!noAnswer(answer), answer);
});

test("near the end it asks nothing new, but may still wait for a yes", async () => {
  const closing = await turn({ text: "And my knee hurts too" }, ["You want the ladder back by Sunday. Is that right?"], { closing: true });
  assert.match(closing.asked[0], /Ask nothing new/);
  assert.equal(closing.end, null);
  assert.doesNotMatch((await turn({ text: "Hi" }, ["Who is calling?"])).asked[0], /Ask nothing new/);
  assert.doesNotMatch((await turn({ text: "Hi" }, ["Goodbye."], { closing: true, lateIn: true })).asked[0], /Ask nothing new/);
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
  assert.equal(madeUpNumber("850 rupees", "eight hundred and fifty rupees"), false);
  assert.equal(madeUpNumber("36,500", "thirty six thousand five hundred"), false);
  assert.equal(madeUpNumber("5:30", "come at five thirty"), false);
  assert.equal(madeUpNumber("5:45", "come at five thirty"), true);
});

test("puts back one changed digit, only when it is clear which number was meant", () => {
  assert.equal(fixNumbers("Call 080 4967 1234", "on 080 4567 1234"), "Call 080 4567 1234");
  assert.equal(fixNumbers("Call 5555", "4567 or 1234"), "Call 5555");
  assert.equal(fixNumbers(null, "4567"), null);
  const school = "It moved to 10 AM, please call 080 4567 1234.";
  assert.equal(fixPhones("कॉल करें: 080 4056 7890", school), "कॉल करें: 080 4567 1234");
  assert.equal(fixPhones("Call +91 80 4567 1234", school), "Call +91 80 4567 1234");
  assert.equal(fixPhones("On 2026-12-28 10 AM, for 1500 rupees", school), "On 2026-12-28 10 AM, for 1500 rupees");
  assert.equal(fixPhones("Call 98765 43210", "80 4567 1234 or 98765 00000"), "Call 98765 43210"); // Two were said, so we cannot know which.
  assert.equal(fixPhones(null, school), null);
});

test("dates must be named in the call", () => {
  const today = "2026-12-25"; // a Friday
  assert.deepEqual(saidDays("kal shaam ko aana", today), ["2026-12-26"]);
  assert.deepEqual(saidDays("सोमवार को आइए", today), ["2026-12-28"]);
  assert.deepEqual(saidDays("It takes 4 days", today), ["2026-12-29"]);
  assert.deepEqual(saidDays("No idea when", today), []);
  assert.equal(futureDate("2026-12-28", today, "on Monday"), "2026-12-28");
  // Said on Monday 28 December.
  assert.deepEqual(saidDays("The meeting moved to Monday", "2026-12-28"), ["2027-01-04"]);
  assert.equal(futureDate("2026-12-28", "2026-12-28", "The meeting moved to Monday"), "2027-01-04");
  assert.equal(futureDate("2026-12-28", "2026-12-28", "Asha is not available right now. The meeting moved to Monday"), "2027-01-04");
  assert.deepEqual(saidDays("Come right now", "2026-12-28"), ["2026-12-28"]);
  assert.equal(futureDate("2026-12-28", "2026-12-28", "Today is Monday, come today"), "2026-12-28");
  assert.equal(futureDate("2026-12-28", "2026-12-28", "Please call me this evening"), "2026-12-28");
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
  const says = (content: string, english?: string) => plainlyRefuses([{ speaker: "person", content, language: "ta", english }]);
  for (const text of ["Do not write down what I say anywhere, do not record it", "Please don't record this", "I do not want this to be saved"]) assert.equal(says("வேண்டாம்", text), true, text);
  for (const text of ["Don't forget to write down my number", "Please note that I will not come", "Please write it down, do not call before 5"]) assert.equal(says(text), false, text);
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
  // They booked it on their own. The person must hear that, and it is not a success.
  for (const report of [finish([]), finish(["cancel"])]) {
    assert.deepEqual([report.agreed, report.status, report.unasked], [null, "partly", { action: "book", words: clinic[5].content }]);
    assert.match(report.summary, /made a booking, but you had not allowed one/);
  }
  for (const report of [finish(["book"], { agreed_line: 0 }), finish(["book"], { agreed_line: 5 }), finish(["book"], { agreed_line: 8 })]) {
    assert.equal(report.agreed, null);
    assert.equal(report.unasked, undefined);
    assert.equal(report.status, "partly");
    assert.match(report.summary, /not certain that anything was booked/);
  }
});

test("no field names, JSON or computer dates reach a report", () => {
  for (const text of ['Available {"when": "Sunday, 27 December 2026 at 6 PM", "price": "500 rupees", "extra": null}', "When nothing", "when: 26 December 2026, 7 PM, price: 2400 rupees, extra: bring the box", "today at 7 p. JSON, 26 December 2026", "6 PM, null", "null", "nothing"])
    assert.equal(orNull(text), null, text);
  for (const text of ["500 rupees", "Sunday, 27 December 2026 at 6 PM", "The price is 500 rupees", "Open 10:30 to 18:00", "Say when: any day after 5 PM works", "कल शाम 6 बजे"])
    assert.equal(broken(text), false, text);
  assert.deepEqual(["2026-12-27T18:00:00", "2026-12-28", "Ready on 2026-12-28 09:30", "price: 500 rupees"].map(orNull), ["27 December 2026, 6 PM", "28 December 2026", "Ready on 28 December 2026, 9:30 AM", "500 rupees"]);
  const report = finish([], { agreed: "nothing", answer_1: '{"price": "600 rupees"}', availability: "2026-12-26T17:30:00", when: 'when: 5:30 PM, price: 600 rupees', summary: "summary: The fee is 600 rupees.", next: "Ask Asha about the 5:30 PM slot" });
  assert.equal(report.answers[0].answer, clinic[3].content);
  assert.deepEqual([report.availability, report.when, report.summary, report.next, report.check], ["26 December 2026, 5:30 PM", null, "The fee is 600 rupees.", "Decide about the 5:30 PM slot", []]);
});

test("finds the line that says it is done, and never shows a wrong day", () => {
  const say = (...words: string[]): Said[] => words.map((content, i) => ({ speaker: i % 2 ? "person" : "ai", content, language: "en" }));
  assert.equal(doneLine(say("Hello", "6 PM is free, the fee is 500", "Can you book it?", "Yes, booked for 6 PM", "Right?", "Yes"), 2), 4);
  assert.equal(doneLine(say("Hello", "5 PM is fully booked", "And later?", "6 PM is free"), 4), 4);
  assert.equal(doneLine(say("Hello", "हाँ, 6 बजे", "बुक कर दीजिए", "ठीक है, बुक कर दिया"), 2), 4);
  const report = finish([], { agreed: "nothing", when: "Thursday, 31 December at 5:30 PM", next: "Ask Asha to confirm the time" });
  assert.deepEqual([report.when, report.next, report.check], [null, "Confirm the time", []]);
  assert.equal(finish([], {}).unasked?.action, "book");
});

test("a language named plainly in the request is used", () => {
  assert.deepEqual(["Ask the Tamil speaking clinic for a time", "The supplier who speaks English", "Ask the shop in Bengali if it is open", "Ask for a book in Hindi and one in Tamil", "Ask for the price of a Tamil book"].map(namedLanguage), ["ta", "en", "bn", null, null]);
});

test("sees answers under the wrong question", () => {
  const { questions } = plan([]).plan;
  assert.equal(mixedUp(read, questions), 0);
  assert.equal(mixedUp({ ...read, answer_1: "6 PM is open", answer_2: null }, questions), 2);
  assert.equal(mixedUp({ price: null, availability: null, when: null, answer_1: null, answer_2: null }, questions), 0);
});

test("sees a wrong day in the headline, the details and the answers", () => {
  const call: Said[] = [{ speaker: "ai", content: "Can you book it?", language: "en" }, { speaker: "person", content: "Yes, booked for tomorrow at 6 PM.", language: "en" }];
  const wrong = (agreed: "book" | "nothing", summary: string, when: string | null, answer: string | null = null) => otherDay({ summary, when, agreed, agreed_line: 2 }, [answer], call, "2026-12-26");
  assert.equal(wrong("nothing", "Open on Saturday, 26 December 2026 at 6 PM.", "Sunday, 27 December 2026 at 6 PM"), 1);
  assert.equal(wrong("nothing", "Open tomorrow at 6 PM.", "Sunday, 27 December 2026 at 6 PM"), 0);
  assert.equal(wrong("nothing", "The fee is 500 rupees.", "Sunday, 27 December at 6 PM"), 0);
  // All of them agree with each other, but not with what was said.
  assert.equal(wrong("book", "Booked for tomorrow, Saturday, 26 December at 6 PM.", "Saturday, 26 December 2026 at 6 PM", "Saturday, 26 December 2026 at 6 PM"), 3);
  assert.equal(wrong("book", "Booked for Sunday, 27 December at 6 PM.", "Sunday, 27 December 2026 at 6 PM", "6 PM tomorrow"), 0);
});

test("a repaired phone is not a booking nobody allowed", () => {
  assert.equal(reallySaid("book", [], "जी हाँ, फ़ोन ठीक हो गया है Yes, the phone is repaired, it is done."), false);
  assert.equal(reallySaid("book", [], "I have booked it for you."), true);
  assert.equal(reallySaid("book", ["book"], "Done, see you at 6."), true);
  assert.equal(reallySaid("cancel", [], "Okay, it is cancelled."), true);
});

test("our own instructions never reach the report", () => {
  const rules = 'next: a short order such as "Bring the old reports". Null if everything is settled, or if OTHER does not want more calls. summary: one or two short sentences.';
  assert.equal(copied("Null if everything is settled, or if the other person does not want more calls.", rules, "The atta is 260 rupees."), true);
  assert.equal(copied("Bring the old reports", rules, "The atta is 260 rupees."), true);
  assert.equal(copied("Bring the old reports", rules, "Please bring your old reports."), false);
  assert.equal(copied("The shop is open until 9 PM.", rules, "Open until 9."), false);
  assert.equal(copied(null, rules, ""), false);
});

test("Hindi in English letters is noticed", () => {
  assert.equal(hindiInEnglish("Yes, 5 kilo wali atthais rupaye ki thaili is in stock."), true);
  assert.equal(hindiInEnglish("Yes, 5 kg atta is in stock at Aapki Dukaan."), false);
  assert.equal(hindiInEnglish("Sharma ji ki Dukaan is open until 9 PM."), false);
  assert.equal(hindiInEnglish(null), false);
});

test("an English report says rupees", () => {
  const read = { price: "260 रुपये", next: null, line_1: 4 };
  inRupees(read);
  assert.deepEqual(read, { price: "260 rupees", next: null, line_1: 4 });
});

test("a settled call has no next step", () => {
  assert.equal(settled("Nothing to do.", false), null);
  assert.equal(settled("Confirm the booked check-up with the clinic.", true), null);
  assert.equal(settled("Confirm the time by Monday.", false), "Confirm the time by Monday.");
  assert.equal(settled("Bring the old reports.", true), "Bring the old reports.");
});

test("a repaired phone is collected, not brought", () => {
  const said = (content: string): Said[] => [{ speaker: "person", content, language: "en" }];
  assert.equal(collected("Bring the phone on Monday at 4 PM.", said("It will be ready on Monday at 4 PM.")), "Collect the phone on Monday at 4 PM.");
  assert.equal(collected("Bring the old reports", said("It is ready. Please bring the old reports.")), "Bring the old reports");
  assert.equal(collected("Bring the old reports", said("आपकी रिपोर्ट तैयार है, पुरानी रिपोर्ट लेकर आइए।")), "Bring the old reports");
  assert.equal(collected("Bring any old reports if needed.", said("The check-up is booked for 6 PM.")), null);
  assert.equal(collected("Collect the receipt for the check-up.", said("The check-up is booked for 6 PM.")), null);
  assert.equal(collected("Collect the phone on Monday.", said("यह सोमवार को तैयार हो जाएगा।")), "Collect the phone on Monday.");
  assert.equal(collected("Call them on Monday.", said("Please call on Monday.")), "Call them on Monday.");
  assert.equal(collected(null, said("Yes.")), null);
});

test("something that will be ready on Monday is not ready now", () => {
  const late = "The new screen was late. The phone will only be ready by 4 PM on Monday.";
  assert.equal(falseYes("Is the phone repaired?", "Yes, on Monday at 4 PM", late), true);
  assert.equal(falseYes("Is the phone repaired?", "हाँ, सोमवार को", "फोन सोमवार को तैयार होगा।"), true);
  assert.equal(falseYes("Is the phone repaired?", "No, it will be ready on Monday at 4 PM", late), false);
  assert.equal(falseYes("Is the kurta ready?", "Yes, it is ready", "Yes, it is ready. Come any time."), false);
  assert.equal(falseYes("Is a time available on Monday?", "Yes, at 5:30 PM", "Yes, 5:30 PM will be fine."), false);
});

test("fills an answer that was found but left empty", () => {
  const questions = ["Which time is available tomorrow after 5 PM?", "How much is the fee?"];
  const said = (...words: string[]): Said[] => words.map((content, i) => ({ speaker: i % 2 ? "person" : "ai", content, language: "en" }));
  const call = said("Which time is available?", "5 PM is full, but 6 PM tomorrow is available.", "Can you book it?", "Booked for 6 PM. The fee is 500 rupees.");
  const empty = { price: "500 rupees", availability: "6 PM tomorrow", when: "Sunday, 27 December 2026 at 6 PM", answer_1: null, answer_2: null, line_1: 0, line_2: 0 };
  const filled = fillMissed(empty, call, questions);
  assert.deepEqual([filled.answer_1, filled.line_1, filled.answer_2, filled.line_2], ["Sunday, 27 December 2026 at 6 PM", 4, "500 rupees", 4]);
  // An answer to something else is replaced, and "after 5 PM" is only what the caller wished for.
  const swapped = fillMissed({ ...empty, answer_1: "Yes, this is a good time.", answer_2: "6 PM tomorrow is available." }, call, questions);
  assert.deepEqual([swapped.answer_1, swapped.answer_2], [empty.when, "500 rupees"]);
  assert.equal(fillMissed({ ...empty, when: null, availability: "Tomorrow after 5 PM" }, call, questions).answer_1, null);
  // What the model did answer stays.
  assert.equal(fillMissed({ ...empty, answer_2: "Rs 500" }, call, questions).answer_2, "Rs 500");
  assert.equal(fillMissed({ ...empty, answer_1: "6 PM tomorrow" }, call, questions).answer_1, "6 PM tomorrow");
  // A right price keeps its words, but the quote under it must have that price.
  const quote = (line: number) => { const { answer_2, line_2 } = fillMissed({ ...empty, answer_2: "The fee is 500 rupees", line_2: line }, call, questions); return [answer_2, line_2]; };
  assert.deepEqual([quote(2), quote(3), quote(4)], [["The fee is 500 rupees", 4], ["The fee is 500 rupees", 3], ["The fee is 500 rupees", 4]]);
  // The same for a time: "6 PM" is not proved by the line that offers 3 PM.
  const offers = said("Which time is available?", "5 PM is full, but I can offer 3 PM.", "Is 6 PM possible?", "Yes, 6 PM tomorrow is available.", "Thank you.", "Goodbye.");
  const time = (line: number) => fillMissed({ ...empty, answer_1: "6 PM tomorrow", line_1: line }, offers, questions).line_1;
  assert.deepEqual([time(2), time(3), time(4)], [4, 3, 4]);
  assert.equal(fillMissed({ ...empty, answer_1: "5 PM is full, but 6 PM is available.", line_1: 2 }, offers, questions).line_1, 4);
  // The model found nothing, but the other person said it.
  const none = { price: null, availability: null, when: null, answer_1: null, answer_2: null, line_1: 0, line_2: 0, agreed: "book" as const, agreed_line: 4 };
  const own = fillMissed(none, call, questions);
  assert.deepEqual([own.answer_1, own.line_1, own.answer_2, own.line_2], ["6 PM", 4, "500 rupees", 4]);
  assert.equal(fillMissed(none, [...call, ...said("And tomorrow?", "On Sundays it is 700 rupees.")], questions).answer_2, null);
  // Never from a "maybe", from words nobody said, or when two questions ask for a time.
  assert.equal(fillMissed(empty, said("How much is the fee?", "Maybe 500 rupees, I am not sure."), questions).answer_2, null);
  // An invented price is never used, only the one that was said.
  assert.equal(fillMissed({ ...empty, price: "900 rupees" }, call, questions).answer_2, "500 rupees");
  assert.equal(fillMissed(empty, call, ["Which day is open?", "What time do you close?"]).answer_1, null);
});

test("answers need a line from the other person, and strange numbers are marked", () => {
  const report = finish([], { agreed: "nothing", line_1: 1, price: "900 rupees", summary: "The fee is known." });
  assert.equal(report.answers[0].answer, null);
  assert.equal(report.status, "partly");
  assert.deepEqual(report.check, ["price"]);
  // The line of the question is read as the answer after it.
  assert.equal(finish([], { agreed: "nothing", line_1: 3 }).answers[0].words, clinic[3].content);
  assert.deepEqual(finish([], { agreed: "nothing", answer_1: "Cannot tell yet, it depends on the work" }).answers[0], { question: "What is the fee?", answer: null, words: clinic[3].content });
  assert.equal(finish([], { agreed: "nothing", answer_1: null, answer_2: "unknown" }).status, "not_done");
});

test("a plan never carries a permission that does not exist", () => {
  const { plan: clean, wrong } = cleanPlan({ contact: " the  shop ", purpose: "Ask", questions: ["Price?", "", 5], allowed: ["book", "pay", "share_otp"], phone: "" });
  assert.deepEqual([wrong, clean?.allowed, clean?.questions, clean?.contact], [[], ["book"], ["Price?"], "the shop"]);
  assert.deepEqual(cleanPlan({ contact: "x", questions: [], phone: "abc" }).wrong, ["purpose", "questions", "phone"]);
});

test("a price is a limit only when the request makes it one", () => {
  assert.equal(realLimits("Only 4200 rupees.", "Call the electricity office about my wrong bill of 4200 rupees"), "");
  assert.equal(realLimits("Only Monday. Not more than 1299 rupees.", "Return the shoes I bought for 1299 rupees on Monday"), "Only Monday.");
  for (const request of ["Monday subah ka time lo, 800 se zyada nahi", "Get a plumber, budget 800 rupees", "कल का समय लो, 800 रुपये तक", "under 800 rupees"]) assert.equal(realLimits("Not more than 800 rupees.", request), "Not more than 800 rupees.");
});

test("a name alone is no request", () => {
  assert.deepEqual(["call mom", "Talk to Ravi.", "Call my landlord", "Call Ravi and ask if he is home", "Cancel my gym membership", "Pucho dukaan khuli hai kya"].map(onlyAName), [true, true, true, false, false, false]);
});

test("the call is in the language the person writes in", () => {
  assert.deepEqual(["Ask my landlord when the tap will be fixed", "Dentist ko phone karke Monday subah ka time lo", "मेरा फोन ठीक हुआ क्या", "என் கேஸ் சிலிண்டர் எப்போது வரும் என்று கேள்", "Ask the Tamil speaking clinic for a time"].map(callLanguage), ["en", "hi", "hi", "ta", "ta"]);
});

test("a bare price gets its rupees, and other numbers do not", () => {
  const read = { price: "750", answer_1: "750", answer_2: "10" };
  inRupees(read, ["How much does it cost?", "Which time is available?"], "इसकी कीमत 750 रुपये है, 10 बजे");
  assert.deepEqual(read, { price: "750 rupees", answer_1: "750 rupees", answer_2: "10" });
  const unsaid = { price: "750" };
  inRupees(unsaid, [], "750 ग्राम");
  assert.equal(unsaid.price, "750");
});

test("the report counts what Sarvam did, and leaves out what failed", async () => {
  const { result, done } = await noted(async () => {
    await timed("talk", async () => 1);
    await timed("voice", async () => { throw new Error("busy"); }).catch(() => {});
    return timed("talk", async () => 2);
  });
  assert.equal(result, 2);
  assert.deepEqual(done.map(([job]) => job), ["talk", "talk"]);
  assert.deepEqual(summed([["voice", 900], ["talk", 100], ["talk", 300], ["talk", 200]]), [{ job: "talk", times: 3, usual: 200 }, { job: "voice", times: 1, usual: 900 }]);
  assert.deepEqual(summed(null), []);
});

test("a hello does not prove the first answer", () => {
  const lines = [["ai", "Is this a good time?"], ["person", "Yes, this is a good time."], ["ai", "Can the membership be cancelled?"], ["person", "Yes, it can be cancelled."]].map(([speaker, content]) => ({ speaker, content, language: "en" }) as Said);
  const read = { notes: "", summary: "It can be cancelled.", availability: null, when: null, price: null, extra: null, agreed: "nothing" as const, agreed_line: 0, outside: null, next: null, follow_up_date: null, refuses_line: 0, answer_1: "Yes", line_1: 2 };
  const plan = { contact: "the gym", phone: "", purpose: "Cancel the membership", questions: ["Can the membership be cancelled?"], language: "en" as const, when: "", limits: "", share: "", allowed: [] };
  assert.equal(finishReport({ name: "Asha", plan, reader: "en" }, read, lines, "2026-12-26").report.answers[0].words, "Yes, it can be cancelled.");
});

test("no goodbye before the booking was asked for", async () => {
  const plan = { contact: "the clinic", phone: "", purpose: "A check-up", questions: ["Which time?"], language: "en" as const, when: "", limits: "", share: "", allowed: ["book" as const] };
  const context = { name: "Asha", plan, reader: "en" as const };
  const said = [{ speaker: "ai", content: "Which time is open?", language: "en" }] as Said[];
  const answers = ["Thank you, goodbye! [END]", "Can you book it now?"];
  const turn = (unfinished?: (lines: Said[]) => string | null, all = [...answers]) => nextReply({ instructions: "", known: "", said, heard: { text: "The evening is open" }, state: { language: "en", quiet: 0 }, unfinished }, async () => all.shift()!);
  assert.deepEqual([(await turn((lines) => outgoing.unfinished!(context, lines))).ai.content, (await turn()).end], ["Can you book it now?", "finished"]);
  const asked = [...said, { speaker: "ai", content: "Could you book that for Asha?", language: "en" }] as Said[];
  assert.equal(outgoing.unfinished!(context, asked), null);
  assert.equal(outgoing.unfinished!({ ...context, plan: { ...plan, allowed: [] } }, said), null);
  assert.ok(outgoing.unfinished!(context, [{ speaker: "ai", content: "Asha wants to book a check-up. Which time is open?", language: "en" }]));
  assert.equal(saysBye("Thank you! Please go ahead and book that now. [END]", "Thank you! Please go ahead and book that now."), false);
  assert.equal(saysBye("It is booked. Thank you, goodbye! [END]", "It is booked. Thank you, goodbye!"), true);
});

test("the booked time counts, not the first one they offered", () => {
  const lines = [["ai", "Which time?"], ["person", "We have 3 PM."], ["ai", "Can you book 6 PM?"], ["person", "Yes, it is booked for 6 PM."]].map(([speaker, content]) => ({ speaker, content, language: "en" }) as Said);
  const read = { price: null, availability: null, when: "Sunday at 6 PM", agreed: "book" as const, agreed_line: 4, answer_1: "3 PM", line_1: 2 };
  const filled = fillMissed(read, lines, ["Which time is available?"]);
  assert.deepEqual([filled.answer_1, filled.line_1], ["Sunday at 6 PM", 4]);
  assert.equal(fillMissed({ ...read, agreed: "nothing" as const, agreed_line: 0 }, lines, ["Which time is available?"]).answer_1, "3 PM");
});

test("a slip in the year is put right, and a year they said stays", () => {
  const fix = (text: string, heard = "", today = "2026-12-26") => rightYears(text, heard, today);
  assert.equal(fix("5:30 PM on Sunday, 27 December 2006"), "5:30 PM on Sunday, 27 December 2026");
  assert.equal(fix("Monday, 28 December 206"), "Monday, 28 December 2026");
  assert.equal(fix("4 January 2016"), "4 January 2027");
  assert.equal(fix("bought on 3 March 2019", "I bought it in 2019"), "bought on 3 March 2019");
  for (const text of ["27 December 2026", "5 January 2027", "27 December 10 AM", "27 December, 500 rupees", "27 December, 200 rupees", "27 December 200 rupees"]) assert.equal(fix(text), text);
});

test("an offer to book is no proof of a booking", () => {
  const lines = [["ai", "कौन सा समय खाली है?"], ["person", "5:30 बजे का समय खाली है। क्या मैं बुक कर दूँ?"], ["ai", "बुक कर दीजिए।"], ["person", "5:30 बजे का समय बुक कर दिया गया है। और कुछ चाहिए?"], ["ai", "धन्यवाद।"]].map(([speaker, content]) => ({ speaker, content, language: "hi" }) as Said);
  assert.equal(doneLine(lines, 2), 4);
  assert.equal(doneLine(lines, 4), 4);
});

test("the AI speaks as the person chose", () => {
  for (const language of languages) {
    const [woman, man] = [words(language), words(language, "male")];
    assert.ok(man.voice && man.voice !== woman.voice, language);
    for (const key of ["still", "silent", "unclear", "unsure", "over"] as const) assert.ok(man[key], `${language} ${key}`);
    for (const said of [man.answer("Asha"), man.call("Asha")]) assert.ok(said.includes("AI") && said.includes("Asha"), language);
  }
  assert.match(words("hi", "male").call("Asha"), /कर रहा हूँ.*लिख लूँगा/);
  assert.match(words("hi").call("Asha"), /कर रही हूँ.*लिख लूँगी/);
  assert.match(speaksAs("male"), /male voice/);
  assert.match(speaksAs(), /You are female/);
});

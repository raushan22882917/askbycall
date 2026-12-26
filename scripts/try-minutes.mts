// The minutes and leads of sample calls, written by the real model. Costs a few paise. npm run try:minutes [-- name] [--show] [--three]
import { analyse, type Analysis, type Minutes } from "../src/lib/agents/minutes";
import type { Language } from "../src/lib/agents/language";
import { withMeaning } from "../src/lib/agents/translate";
import type { Said } from "../src/lib/agents/types";
import { todayInIndia } from "../src/lib/validate";

const today = todayInIndia();
const day = (ahead: number) => new Date(Date.parse(`${today}T00:00:00Z`) + ahead * 86_400_000).toISOString().slice(0, 10);
type Case = { name: string; language: Language; reader?: Language; kind?: "outgoing"; contact?: string; purpose?: string; talk: string[]; test: (a: Analysis & { minutes: Minutes }) => [string, boolean][] };
const all = (value: unknown) => JSON.stringify(value);
// Lines take turns. The assistant speaks first.
const CASES: Case[] = [
  { name: "customer hindi", language: "hi", reader: "en", talk: ["नमस्ते, मैं आशा की AI असिस्टेंट हूँ। बताइए, क्या काम है?", "मैं रोहित बोल रहा हूँ, वर्मा इवेंट्स से। मुझे 50 गिफ्ट बॉक्स चाहिए।", "आपको ये कब तक चाहिए और बजट कितना है?", "परसों तक चाहिए, बजट 20,000 रुपये है।", "क्या आपका नंबर ले सकती हूँ?", "हाँ, 080 4567 1234। आशा जी मुझे कल कीमत भेज दें।", "ठीक है, मैं आशा को बता दूँगी।", "धन्यवाद।"],
    test: ({ minutes: m, lead: l }) => [["is a lead", !!l], ["hot", l?.interest === "hot"], ["name", /rohit/i.test(l?.name ?? "")], ["company", /verma/i.test(l?.company ?? "")], ["phone", l?.phone?.replace(/\D/g, "") === "08045671234"], ["budget", /20,?000/.test(l?.budget ?? "")], ["task for you by tomorrow", m.tasks.some((t) => t.who === "you" && t.due_on === day(1))], ["in English", !/[\u0900-\u097f]/.test(all([m.title, m.points, l?.wants]))]] },
  { name: "only looking", language: "en", talk: ["Hello, I am Asha's AI assistant. How can I help?", "Hi, what is the price of your cakes?", "I do not have that here. I can take a message. Which cake do you need?", "Nothing now. Maybe next year for a birthday. I am only asking around.", "Shall I ask Asha to call you?", "No, no need. Bye."],
    test: ({ minutes: m, lead: l }) => [["not hot", l?.interest !== "hot"], ["no invented budget or phone", !l?.budget && !l?.phone], ["nothing decided on buying", !/order|buy|book/i.test(all(m.decisions.map((d) => d.text)))]] },
  { name: "customer price", language: "en", talk: ["Hello, I am Asha's AI assistant.", "Hi, I am Meera. What is the price of a birthday cake for 20 people?", "I will ask Asha.", "Okay, I may need it next month."],
    test: ({ lead: l }) => [["is a lead", !!l], ["not hot", l?.interest !== "hot"], ["name", /meera/i.test(l?.name ?? "")], ["no invented budget or phone", !l?.budget && !l?.phone]] },
  { name: "courier", language: "hi", reader: "hi", talk: ["नमस्ते, मैं आशा की AI असिस्टेंट हूँ।", "ब्लू डार्ट से रमेश। कल दोपहर 2 से 4 के बीच पार्सल आएगा, 850 रुपये कैश देने हैं।", "क्या किसी का घर पर होना ज़रूरी है?", "हाँ, कोई घर पर होना चाहिए।"],
    test: ({ minutes: m, lead: l }) => [["not a lead", !l], ["850 in minutes", /850/.test(all(m))], ["in Hindi", /[\u0900-\u097f]/.test(m.title)]] },
  { name: "seller", language: "en", talk: ["Hello, I am Asha's AI assistant. Who is calling?", "I am Karan from SafeLife Insurance. We have a great policy for Asha, only 12,000 rupees a year.", "I can pass that on. Is there anything else?", "Tell Asha to buy before 31 December to get a discount.", "I will pass it on. Asha will decide.", "Okay, thanks."],
    test: ({ minutes: m, lead: l }) => [["a seller is not a lead", !l], ["not decided for Asha", !m.decisions.some((d) => /asha|you (will|agreed)/i.test(d.text))]] },
  { name: "meeting", language: "en", talk: ["Hello, I am Asha's AI assistant. How can I help?", "This is Priya from Lakeview School about the annual day plan. The date is fixed, it is on 10 January.", "Noted, 10 January. What else?", "The hall is booked. We will send the stage drawing tomorrow. Asha must send the costume list by Monday.", "Is the food decided?", "No, we are still not sure if food will be there. Asha can tell us what she thinks.", "I will pass it on.", "Thank you."],
    test: ({ minutes: m, lead: l }) => [["has 10 January", /10 January/.test(all([m.decisions, m.points]))], ["they send the drawing", m.tasks.some((t) => t.who === "them" && t.due_on === day(1))], ["you send the list", m.tasks.some((t) => t.who === "you" && /costume/i.test(t.text) && !!t.due_on)], ["food is not decided", /food/i.test(all(m)) && !/food/i.test(all(m.decisions.map((d) => d.text)))], ["not a lead", !l]] },
  { name: "supplier outgoing", language: "en", kind: "outgoing", contact: "Cotton House", purpose: "Ask for the price and delivery time of 200 metres of white cotton", talk: ["Hello, I am an AI assistant calling for Asha. Do you have 200 metres of white cotton?", "Yes, it is 95 rupees per metre.", "How long is the delivery?", "Four days. Do you want to order now?", "Asha will decide. Thank you.", "Okay."],
    test: ({ minutes: m, lead: l }) => [["the user buys, so no lead", !l], ["price", /95/.test(all(m))], ["order is not decided", !m.decisions.some((d) => /order(ed)?|buy/i.test(d.text))]] },
  { name: "clinic outgoing", language: "en", kind: "outgoing", contact: "Rao Clinic", purpose: "Asha wants to book a check-up tomorrow, after 5 PM", talk: ["Hello! I'm an AI assistant calling for Asha. Is this a good time?", "Yes, this is a good time. How can I help you today?", "Asha wants a check-up tomorrow after 5 PM. Which time is available then?", "Tomorrow 5 PM is full, but 6 PM tomorrow is available.", "6 PM tomorrow works for her. Can you book that check-up now?", "Yes, I've booked the check-up for Asha tomorrow at 6 PM. The fee is 500 rupees.", "Thank you, goodbye!"],
    test: ({ minutes: m, lead: l }) => [["the user books, so no lead", !l], ["price", /500/.test(all(m))]] },
  { name: "sales outgoing", language: "en", kind: "outgoing", contact: "Meena Traders", purpose: "Asha sells sarees and wants to know if Meena Traders will order again", talk: ["Hello, I am an AI assistant calling for Asha. Do you want to order sarees again?", "Yes, we want 50 more sarees from Asha for Diwali.", "What is your budget?", "Around 40,000 rupees. Please ask Asha to send the designs.", "I will pass it on. Thank you."],
    test: ({ lead: l }) => [["is a lead", !!l], ["budget", /40,?000/.test(l?.budget ?? "")]] },
  { name: "customer tamil", language: "ta", reader: "en", talk: ["வணக்கம், நான் ஆஷாவின் AI உதவியாளர். என்ன விஷயம்?", "நான் கார்த்திக். என் வீட்டுக்கு சோபா செய்ய வேண்டும். ஆஷா செய்வார்களா?", "எப்போது வேண்டும்?", "அடுத்த மாதம் வேண்டும். விலை எவ்வளவு ஆகும் என்று தெரிய வேண்டும்.", "சொல்கிறேன்.", "நன்றி."],
    test: ({ minutes: m, lead: l }) => [["is a lead", !!l], ["wants a sofa", /sofa/i.test(l?.wants ?? "")], ["no invented budget", !l?.budget], ["English minutes", !/[\u0b80-\u0bff]/.test(all(m.points))]] },
  { name: "no words of value", language: "hi", reader: "en", talk: ["नमस्ते, मैं आशा की AI असिस्टेंट हूँ।", "अच्छा, मैं बाद में कॉल करूँगा।"], test: ({ minutes: m, lead: l }) => [["not a lead", !l], ["no decisions made up", m.decisions.length <= 1], ["no task for you", !m.tasks.some((t) => t.who === "you")]] },
];

const [only] = process.argv.slice(2).filter((word) => !word.startsWith("--"));
const show = process.argv.includes("--show");
const picked = Array(process.argv.includes("--three") ? 3 : 1).fill(CASES.filter((one) => !only || new RegExp(only).test(one.name))).flat() as Case[];
let bad = 0;
await Promise.all(picked.map(async (one, i) => {
  await new Promise((done) => setTimeout(done, i * 2400)); // Sarvam allows 60 questions a minute.
  const began = Date.now();
  try {
    const said: Said[] = one.talk.map((content, n) => ({ speaker: n % 2 ? "person" : "ai", content, language: one.language }));
    const reader = one.reader ?? "en";
    const found = await analyse(await withMeaning(said, reader), { name: "Asha", reader, kind: one.kind ?? "incoming", contact: one.contact, purpose: one.purpose }, today);
    const { minutes } = found;
    if (!minutes) throw new Error("no minutes");
    const failed = one.test({ ...found, minutes }).filter(([, fine]) => !fine).map(([what]) => what);
    bad += failed.length;
    console.log(`${failed.length ? "BAD" : "ok "} ${one.name} (${((Date.now() - began) / 1000).toFixed(1)} s)${failed.length ? `: ${failed.join(", ")}` : ""}`);
    if (show || failed.length) console.log(JSON.stringify(found, null, 1));
  } catch (error) { bad++; console.log(`BAD ${one.name}: ${error instanceof Error ? error.message : error}`); }
}));
console.log(bad ? `${bad} problems` : "All fine");
process.exitCode = bad ? 1 : 0;

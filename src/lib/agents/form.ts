// The boxes of the knowledge base form. The app and the server hold the same file, and a test compares them.

export type Who = "personal" | "business" | "student" | "shop" | "other";
export type Box = {
  /** Never change a key: saved answers are found by it. */ key: string; category: "profile" | "schedule" | "calls" | "people" | "answers" | "safety";
  label: string; /** What the AI reads before the answer. */ note: string; example: string; /** Who may hear it, until the person changes it. */ hears: "public" | "trusted" | "private";
  /** Only for these kinds of people. */ only?: readonly Who[];
};

const SELLS = ["business", "shop", "other"] as const;
export const FORM: readonly Box[] = [
  { key: "work", category: "profile", label: "What you do", note: "Work", example: "Accountant in a school", hears: "public", only: ["personal", "business", "other"] },
  { key: "course", category: "profile", label: "Your course and college", note: "Studies", example: "Second year B.Com", hears: "public", only: ["student"] },
  { key: "shop", category: "profile", label: "Your shop or service", note: "Shop or service", example: "Blouse and suit stitching", hears: "public", only: ["shop"] },
  { key: "city", category: "profile", label: "Your city", note: "City", example: "Jaipur", hears: "public" },
  { key: "languages", category: "profile", label: "Languages you speak", note: "Languages", example: "Hindi and English", hears: "public" },
  { key: "free", category: "schedule", label: "When you are free", note: "Free", example: "After 6 PM, and on Sunday", hears: "trusted" },
  { key: "busy", category: "schedule", label: "When you are busy", note: "Busy", example: "10 AM to 5 PM on weekdays", hears: "trusted" },
  { key: "callback", category: "schedule", label: "Best time to call you back", note: "Best time to call back", example: "Between 7 and 9 PM", hears: "trusted" },
  { key: "urgent", category: "calls", label: "What is urgent for you", note: "Mark the call as urgent if it is about this", example: "A delivery that is waiting at the door", hears: "public" },
  { key: "ask", category: "calls", label: "What your AI should ask callers", note: "Ask the caller this", example: "The bill number, if it is about an order", hears: "public" },
  { key: "family", category: "people", label: "Family", note: "Family", example: "Rahul is my brother", hears: "private" },
  { key: "others", category: "people", label: "Friends and colleagues", note: "Friends and colleagues", example: "Meena works with me", hears: "private" },
  { key: "hours", category: "answers", label: "Opening hours", note: "Opening hours", example: "10 AM to 8 PM, closed on Tuesday", hears: "public", only: SELLS },
  { key: "prices", category: "answers", label: "Prices", note: "Prices", example: "Blouse stitching starts at 450 rupees", hears: "public", only: SELLS },
  { key: "place", category: "answers", label: "Where customers find you", note: "Where customers find us", example: "Near the bus stand, first floor", hears: "public", only: SELLS },
  { key: "common", category: "answers", label: "A common question and your answer", note: "Common question and answer", example: "Can I send you a message? Yes, any time", hears: "public" },
  { key: "common2", category: "answers", label: "Another question and your answer", note: "Another common question and answer", example: "", hears: "public" },
  { key: "contact", category: "safety", label: "Emergency contact", note: "Emergency contact", example: "My brother Rahul", hears: "private" },
  { key: "emergency", category: "safety", label: "What to do in an emergency", note: "In an emergency", example: "Tell the caller to ring my family first", hears: "private" },
];

/** How the AI asks for each box, why it needs the answer, and what a good answer has in it. The voices in mobile/assets/ask say the first part. */
export const ASK: Record<string, { ask: string; why: string; tell: string }> = {
  work: { ask: "What work do you do?", why: "Callers often want to know who they have reached.", tell: "Say your job and where you work." },
  course: { ask: "What do you study, and where?", why: "Callers often want to know who they have reached.", tell: "Say your year, your course and your college." },
  shop: { ask: "What is your shop or service?", why: "New customers ask what you do before they come.", tell: "Say the name of your shop and what you sell or do." },
  city: { ask: "Which city are you in?", why: "Your AI can then tell callers if you are near them.", tell: "Say only the city or area, not your full address." },
  languages: { ask: "Which languages do you speak?", why: "Your AI can tell callers how they can talk to you.", tell: "Say every language you are happy to talk in." },
  free: { ask: "When are you free?", why: "Your AI can tell your trusted contacts when to reach you.", tell: "Say the days and the times." },
  busy: { ask: "When are you busy?", why: "Your AI can tell your trusted contacts why you do not pick up.", tell: "Say the days, and from when to when." },
  callback: { ask: "When is the best time to call you back?", why: "Your trusted contacts then know when to try again.", tell: "Say a time of the day, and a day if it matters." },
  urgent: { ask: "Which calls are urgent for you?", why: "Your AI marks these calls as urgent in your report.", tell: "Say what cannot wait. Everything else is a normal message." },
  ask: { ask: "What should your AI ask every caller?", why: "You then have the details you need when you call back.", tell: "Say the one detail that is often missing." },
  family: { ask: "Who is in your family?", why: "This stays private until you change who may hear it.", tell: "Say each name, and who they are to you." },
  others: { ask: "Which friends or colleagues call you often?", why: "This stays private until you change who may hear it.", tell: "Say each name, and how you know them." },
  hours: { ask: "When are you open?", why: "Your AI can then answer this for you, at any time.", tell: "Say when you open, when you close, and the day you are closed." },
  prices: { ask: "What do your main things cost?", why: "Your AI tells callers only the prices you give it.", tell: "Say each thing with its price in rupees." },
  place: { ask: "Where do customers find you?", why: "Your AI can then tell customers the way.", tell: "Say a place nearby that people know, and the floor." },
  common: { ask: "What do people often ask you, and what do you answer?", why: "Your AI can then give your answer, in your words.", tell: "Say the question first, and then your answer." },
  common2: { ask: "What else do people ask you, and what do you answer?", why: "Your AI can then give your answer, in your words.", tell: "Say the question first, and then your answer." },
  contact: { ask: "Who should be called in an emergency?", why: "This stays private until you change who may hear it.", tell: "Say the name, and who they are to you." },
  emergency: { ask: "What should happen in an emergency?", why: "This stays private until you change who may hear it.", tell: "Say the first thing to do, in one sentence." },
};

/** What the AI asks during the setup, one after the other. The other boxes can be asked later. */
export const FIRST: Record<Who, readonly string[]> = {
  personal: ["work", "city", "languages", "busy", "callback", "urgent", "ask", "common"],
  business: ["work", "city", "hours", "prices", "callback", "urgent", "ask", "common"],
  student: ["course", "city", "languages", "busy", "callback", "urgent", "ask", "common"],
  shop: ["shop", "city", "hours", "place", "prices", "urgent", "ask", "common"],
  other: ["work", "city", "languages", "busy", "callback", "urgent", "ask", "common"],
};

/** The three longer questions of older versions of the app, which are still on some phones. */
export const TALK: Record<Who, readonly [string, string, string]> = {
  personal: ["What do you do, and which city are you in?", "When are you free, and when are you busy?", "What do people call you about, and what is urgent?"],
  business: ["What is your work, and which city are you in?", "When do you work, and when should people call back?", "What do clients ask, and what should your AI tell them?"],
  student: ["What do you study, and where?", "When are you in class, and when are you free?", "What do people call you about, and what is urgent?"],
  shop: ["What is your shop or service, and which city is it in?", "When are you open, and when should people call back?", "What do customers ask, and what are your prices?"],
  other: ["What do you do, and which city are you in?", "When are you free, and when are you busy?", "What do people call you about, and what should your AI tell them?"],
};

export const PRIVATE = /\b(hospital|medical|medicine|disease|doctor|salary|income|address|live[sd]? (at|in|near)|house|flat no|school|location|birth|rehta|rehti|rahta|rahti|aadhaar|pan card|passport|emergency)\b|अस्पताल|दवा|बीमारी|वेतन|पता|घर|रहता|रहती|लोकेशन/iu;

export const boxesFor = (who: Who | undefined, category: Box["category"]) => FORM.filter((box) => box.category === category && (!box.only || box.only.includes(who ?? "other")));
/** Our suggestion for who may hear an answer. The person sees it below the box and can change it. */
/** "Open until 8" uses the same Hindi word as "lives in". */
const OPEN = /\b(khul[aie]|band|free|busy|open|closed?) (rehta|rehti|rahta|rahti)\b|(खुला|खुली|बंद|फ्री|बिज़ी|व्यस्त) (रहता|रहती)/giu;
export const hears = (box: Box, answer: string) => (PRIVATE.test(answer.replace(OPEN, "")) ? "private" : box.hears);
export const asNote = (box: Box, answer: string) => `${box.note}: ${answer}`;
export const asAnswer = (box: Box, note: string) => (note.startsWith(`${box.note}: `) ? note.slice(box.note.length + 2) : note);
export const LONGEST_ANSWER = 300; // letters
/** Puts a new answer behind what is already in the box. What is there already is not written twice, and nothing is cut in the middle. */
export function joined(before: string, more: string) {
  const old = before.trim(), next = more.trim();
  if (!old || !next) return old || next;
  if (old.toLowerCase().includes(next.toLowerCase())) return old;
  const both = `${old}, ${next}`;
  return both.length <= LONGEST_ANSWER ? both : old;
}

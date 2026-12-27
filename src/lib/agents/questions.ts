// Questions that suit each kind of person. The app has the same list in mobile/src/lib/questions.ts, and a test compares them.

export const PEOPLE = [["personal", "Personal Assistant"], ["business", "Business / Professional"], ["student", "Student"], ["shop", "Shop / Service"], ["other", "Custom"]] as const;
export type Person = (typeof PEOPLE)[number][0];

export const SUGGESTED: Record<Person, readonly string[]> = {
  personal: ["Is it urgent?", "When is a good time to call you back?"],
  business: ["Is it about new work or earlier work?", "When do you need it?", "What is your budget?"],
  student: ["Is it about classes, exams or a project?", "Is there a last date?"],
  shop: ["Which item or service do you need?", "How many do you need?", "Do you want delivery or will you come yourself?"],
  other: [],
};
export const MOST_QUESTIONS = 6;
export const LONGEST_QUESTION = 120;

/** Tidy, short and each only once. Null when there are too many or one is too long. */
export function cleanQuestions(input: unknown): string[] | null {
  if (!Array.isArray(input)) return [];
  const list = [...new Set(input.filter((one) => typeof one === "string").map((one: string) => one.replace(/[{}<>]/g, " ").replace(/\s+/g, " ").trim()).filter(Boolean))];
  return list.length > MOST_QUESTIONS || list.some((one) => one.length > LONGEST_QUESTION) ? null : list;
}
const KNOWN = new Set(Object.values(SUGGESTED).flat());
/** What the person wrote themself. */
export const ownQuestions = (list: string[]) => list.filter((one) => !KNOWN.has(one));

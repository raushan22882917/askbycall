// Questions that suit each kind of person. The server has the same list in src/lib/agents/questions.ts, and a test compares them.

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

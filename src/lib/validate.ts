const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const text = (value: unknown) => (typeof value === "string" ? value : "");

export function cleanName(value: unknown) {
  const name = text(value).replace(/\s+/g, " ").trim();
  return name.length >= 1 && name.length <= 40 ? name : null;
}

export function cleanEmail(value: unknown) {
  const email = text(value).trim().toLowerCase();
  return email.length <= 254 && EMAIL.test(email) ? email : null;
}

export function passwordProblem(value: unknown) {
  const password = text(value);
  if (password.length < 10) return "Use at least 10 characters.";
  if (password.length > 200) return "Use 200 characters or fewer.";
  if (new Set(password).size < 4) return "This password is too easy to guess. Mix in more characters.";
  return null;
}

export function cleanRequest(value: unknown) {
  const request = text(value).replace(/\s+/g, " ").trim();
  return request.length >= 3 && request.length <= 500 ? request : null;
}

/** Accepts a real YYYY-MM-DD date from the past two years up to today. */
export function cleanWaitingSince(value: unknown, today: string) {
  const date = text(value);
  if (!date) return today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return null;
  const age = (Date.parse(`${today}T00:00:00Z`) - parsed.getTime()) / 86_400_000;
  return age >= 0 && age <= 730 ? date : null;
}

export function todayInIndia(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}

export const isUuid = (value: unknown): value is string =>
  /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(text(value));

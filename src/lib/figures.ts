// Small rules for the dashboard's numbers and lists. No database here, so they are easy to test.

export const RANGES = [7, 30, 84] as const;
export type Range = (typeof RANGES)[number];
export const rangeName = (days: Range) => (days === 84 ? "12 weeks" : `${days} days`);
export const readRange = (value: unknown): Range => RANGES.find((days) => String(days) === value) ?? 30;

export type Day = { day: string; phone: number; app: number };
export type Bar = { from: string; to: string; phone: number; app: number };

/** One bar for each day. Twelve weeks become one bar for each week. */
export function toBars(days: Day[], range: Range): Bar[] {
  const size = range === 84 ? 7 : 1;
  const bars: Bar[] = [];
  for (let i = 0; i < days.length; i += size) {
    const part = days.slice(i, i + size);
    bars.push({ from: part[0].day, to: part[part.length - 1].day, phone: part.reduce((sum, { phone }) => sum + phone, 0), app: part.reduce((sum, { app }) => sum + app, 0) });
  }
  return bars;
}

/** Whole, round steps from zero to just above the highest bar. */
export function ticks(most: number) {
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((size) => size * 4 >= most) ?? Math.ceil(most / 4 / 1000) * 1000;
  const top = Math.max(1, Math.ceil(most / step));
  return Array.from({ length: top + 1 }, (_, i) => i * step);
}

/** Says how a number changed, and always against what. */
export function change(now: number, before: number, range: Range) {
  const than = `the ${rangeName(range)} before`;
  if (now === before) return now ? `Same as ${than}` : `Also none in ${than}`;
  return `${Math.abs(now - before)} ${now > before ? "more" : "fewer"} than ${than}`;
}

export const KINDS = { phone: "Phone call", app: "Talk in the app", practice: "Call for you, practised" } as const;
export type CallKind = keyof typeof KINDS;

export type Filters = { q: string; kind: CallKind | ""; needs: boolean; days: Range | 0; page: number };
type Given = Record<string, string | string[] | undefined>;

export function readFilters(given: Given): Filters {
  const one = (name: string) => (typeof given[name] === "string" ? given[name] : "");
  const page = Number(one("page"));
  return {
    q: one("q").replace(/\s+/g, " ").trim().slice(0, 80),
    kind: Object.hasOwn(KINDS, one("kind")) ? (one("kind") as CallKind) : "",
    needs: one("needs") === "1",
    days: RANGES.find((days) => String(days) === one("days")) ?? 0,
    page: Number.isInteger(page) && page > 1 && page < 10_000 ? page : 1,
  };
}

/** The same list again, with something changed. */
export function filterQuery(filters: Filters, change: Partial<Filters> = {}) {
  const { q, kind, needs, days, page } = { ...filters, page: 1, ...change };
  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (kind) query.set("kind", kind);
  if (needs) query.set("needs", "1");
  if (days) query.set("days", String(days));
  if (page > 1) query.set("page", String(page));
  return query.size ? `?${query}` : "";
}

/** One cell of the file for Excel. Callers choose some of these words, so nothing may start a formula. */
export function cell(value: unknown) {
  const text = String(value ?? "").replace(/\r?\n/g, " ");
  return `"${(/^[\s]*[=+\-@\t]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
}

export function length(seconds: number | null) {
  if (seconds === null || seconds < 0) return "";
  return seconds < 60 ? `${seconds} sec` : `${Math.floor(seconds / 60)} min ${seconds % 60} sec`;
}


export type Line = { role: "assistant" | "user"; content: string; translation?: string | null; second?: number | null };

const bare = (text: string) => text.replace(/[\s।.,?!]+/g, " ").trim();

/** Speech arrives in growing pieces, so a longer piece replaces the shorter one before it. */
export function addLine(lines: Line[], next: Line): Line[] {
  const last = lines.at(-1);
  if (last?.role !== next.role) return [...lines, next];
  if (bare(next.content).startsWith(bare(last.content))) return [...lines.slice(0, -1), next];
  if (bare(last.content).startsWith(bare(next.content))) return lines;
  return [...lines.slice(0, -1), { ...next, content: `${last.content} ${next.content}` }];
}

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds) % 60).padStart(2, "0")}`;

export const waited = (days: number) => (days === 0 ? "Today" : days === 1 ? "1 day" : `${days} days`);

/** The server explains a refusal in one of four ways. */
export function readProblem(reply: Record<string, unknown>): { message: string; fields: Record<string, string> } | null {
  if (reply.errors) return { message: "", fields: reply.errors as Record<string, string> };
  if (Array.isArray(reply.wrong)) return { message: "", fields: Object.fromEntries(reply.wrong.map((name) => [name, "Please fill this in"])) };
  const message = reply.message ?? reply.problem;
  return typeof message === "string" && message ? { message, fields: {} } : null;
}

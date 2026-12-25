import { listCalls } from "@/lib/dashboard";
import { cell, KINDS, readFilters } from "@/lib/figures";
import { currentUser } from "@/lib/session";
import { todayInIndia } from "@/lib/validate";

const MOST = 2000;

/** The calls on the list, as a file Excel can open. Only the person's own calls. */
export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return new Response("Please log in again.", { status: 401 });
  const filters = readFilters(Object.fromEntries(new URL(request.url).searchParams));
  const { rows } = await listCalls(user, { ...filters, page: 1 }, MOST);
  const lines = [
    ["Date", "Time", "Kind", "Who", "Number", "Urgency", "Seconds", "Summary", "Message"],
    ...rows.map((row) => [row.day, row.time, KINDS[row.kind], row.who, row.number, row.urgency, row.seconds, row.summary, row.message]),
  ].map((line) => line.map(cell).join(","));
  // The first character tells Excel to read Hindi correctly.
  return new Response(`\uFEFF${lines.join("\r\n")}\r\n`, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="askbycall-${todayInIndia()}.csv"`, "Cache-Control": "no-store" },
  });
}

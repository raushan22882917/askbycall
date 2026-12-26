import { answer, reply } from "@/lib/agents/api";
import { currentGuest, demoFull, newGuest } from "@/lib/guest";

// The same two assistants as in the app, for visitors of the demo page without an account.

const COSTS: Record<string, string> = { "POST tasks": "plan", "POST voice-note": "voice", "POST sessions": "talk", "POST watch": "talk", "POST tasks/watch": "talk", "POST sessions/turn": "turn", "POST sessions/watch": "turn", "POST sessions/finish": "report" };

async function handle(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  // Another website must not spend a visitor's share.
  const from = request.headers.get("sec-fetch-site");
  if (from && from !== "same-origin") return reply({ message: "Not allowed" }, 403);
  const { path } = await params;
  const [area, , action] = path;

  // Ringing a phone needs the app and an account.
  if (area === "callbacks" || area === "ring-key" || action === "run") return reply({ message: "Not found" }, 404);

  const cost = COSTS[`${request.method} ${[area, action].filter(Boolean).join("/")}`];
  const known = await currentGuest();
  if (!known && !(request.method === "POST" && path.length === 1)) return reply({ message: "This demo has ended. Please start again." }, 401);
  if ((cost && (await demoFull(cost))) || (!known && (await demoFull("guest")))) return reply({ message: "Today’s free demo talks are used up. Please come back tomorrow." }, 429);
  return answer(request, known ?? (await newGuest()), path);
}

export { handle as GET, handle as POST, handle as DELETE };

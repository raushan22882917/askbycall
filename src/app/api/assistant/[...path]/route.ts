import { addTask, approveTask, cancelTask, deleteSession, finishSession, getSession, getTask, hearRequest, overview, saveSettings, setReminder, startSession, takeTurn } from "@/lib/agents/sessions";
import { appToken, currentUser } from "@/lib/session";
import { isUuid } from "@/lib/validate";

// The two AI assistants, for the phone app. Sound comes in here, so this route takes bigger messages than the others.

const MOST = 1_400_000; // 30 seconds of sound
const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

async function handle(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const [area, id, action, ...more] = path;
  // Checked before the message is read, so strangers cannot send us big files.
  const user = (await appToken()) ? await currentUser() : null;
  if (!user) return reply({ message: "Please log in again." }, 401);

  let body: Record<string, unknown> = {};
  if (request.method === "POST") {
    const size = Number(request.headers.get("content-length") ?? NaN);
    if (!(size <= MOST)) return reply({ message: "This is too long." }, 413);
    const sent = await request.json().catch(() => null);
    if (!sent || typeof sent !== "object" || Array.isArray(sent)) return reply({ message: "The app sent something unreadable." }, 400);
    body = sent;
  }

  const found = (item: object | null) => (item ? reply(item) : reply({ message: "This is no longer here." }, 404));
  switch (`${request.method} ${[area, id && (isUuid(id) ? ":id" : id), action, ...more].filter(Boolean).join("/")}`) {
    case "GET overview": return reply(await overview(user));
    case "POST settings": return reply(await saveSettings(user, body));
    case "POST voice-note": return reply(await hearRequest(user, body.audio));
    case "POST tasks": return reply(await addTask(user, body.request, body));
    case "GET tasks/:id": return found(await getTask(user, id));
    case "POST tasks/:id/approve": return reply(await approveTask(user, id, body.plan));
    case "POST tasks/:id/cancel": return reply(await cancelTask(user, id));
    case "POST sessions": return reply(await startSession(user, body.kind === "outgoing" ? "outgoing" : "incoming", body.task));
    case "GET sessions/:id": return found(await getSession(user, id));
    case "POST sessions/:id/turn": return reply(await takeTurn(user, id, body));
    case "POST sessions/:id/finish": return reply(await finishSession(user, id, body.reason));
    case "DELETE sessions/:id": return reply(await deleteSession(user, id));
    case "POST reminders/:id": return reply(await setReminder(user, id, body.done !== false));
    default: return reply({ message: "Not found" }, 404);
  }
}

export { handle as GET, handle as POST, handle as DELETE };

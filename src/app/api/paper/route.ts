import { MOST_BYTES } from "@/lib/agents/paper";
import { readForReceptionist } from "@/lib/agents/sessions";
import { currentUser } from "@/lib/session";

// A photo or PDF for the AI receptionist, from the website or the app. It is read once and not kept.

export const maxDuration = 90;
const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return reply({ message: "Please log in again." }, 401);
  // Only a script of our own site can send JSON with the login cookie.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return reply({ message: "This could not be read." }, 415);
  if (!(Number(request.headers.get("content-length") ?? NaN) <= MOST_BYTES * 1.4)) return reply({ message: "Please choose a file of up to 4 MB." }, 413);
  const sent = await request.json().catch(() => null);
  return reply(await readForReceptionist(user, sent?.file));
}

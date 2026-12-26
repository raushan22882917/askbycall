import { reply } from "@/lib/agents/api";
import { whatRings } from "@/lib/agents/callbacks";
import { noteRinging } from "@/lib/lines";

const keyOf = (request: Request) => /^Bearer ([\w-]{43})$/.exec(request.headers.get("authorization") ?? "")?.[1];

// The phone asks here while the app is closed. Its key opens nothing but this page.
export async function GET(request: Request) {
  const key = keyOf(request);
  const now = key ? await whatRings(key) : null;
  return now ? reply(now) : reply({ message: "Not allowed" }, 401);
}

/** The phone tells who is ringing it, so a forwarded call finds its person. */
export async function POST(request: Request) {
  const key = keyOf(request);
  if (!key || Number(request.headers.get("content-length") ?? 0) > 500) return reply({ message: "Not allowed" }, 401);
  const body = (await request.json().catch(() => null)) as { caller?: unknown } | null;
  return (await noteRinging(key, body?.caller)) ? reply({}) : reply({ message: "Not allowed" }, 401);
}

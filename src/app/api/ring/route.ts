import { reply } from "@/lib/agents/api";
import { whatRings } from "@/lib/agents/callbacks";

// The phone asks here while the app is closed. Its key opens nothing else.
export async function GET(request: Request) {
  const key = /^Bearer ([\w-]{43})$/.exec(request.headers.get("authorization") ?? "")?.[1];
  const now = key ? await whatRings(key) : null;
  return now ? reply(now) : reply({ message: "Not allowed" }, 401);
}

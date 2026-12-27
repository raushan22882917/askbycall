import { settingsForCall, settingsForSharedCall } from "@/lib/lines";
import { readSharedCall } from "@/lib/router";
import { same } from "@/lib/signature";

// Sarvam's agent asks this when a real call starts: whose number is it, and how should it answer?

export const dynamic = "force-dynamic";
const send = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

function allowed(request: Request) {
  const key = process.env.LINE_KEY ?? "";
  return key.length >= 32 && same(request.headers.get("authorization") ?? "", `Bearer ${key}`);
}

export async function GET(request: Request) {
  if (!allowed(request)) return send({ message: "Not allowed" }, 401);
  const settings = await settingsForCall(new URL(request.url).searchParams.get("line") ?? "");
  return settings ? send(settings) : send({ message: "Not found" }, 404);
}

/** The shared number, and one that is not shared yet. Phone numbers come in the body, so they are never written in a web address or its logs. */
export async function POST(request: Request) {
  if (!allowed(request)) return send({ message: "Not allowed" }, 401);
  const body = (await request.json().catch(() => null)) as { line?: unknown } | null;
  const call = readSharedCall(body);
  // Only if they came, never the numbers themselves.
  console.log(`Call start: id ${!!call.id}, caller ${!!call.caller}, forwarded from ${!!call.forwardedFrom}`);
  const settings = await settingsForSharedCall(String(body?.line ?? ""), call);
  return settings ? send(settings) : send({ message: "Not found" }, 404);
}

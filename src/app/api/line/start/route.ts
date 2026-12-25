import { settingsForCall } from "@/lib/lines";
import { same } from "@/lib/signature";

// Sarvam's agent asks this when a real call starts: whose number is it, and how should it answer?

export const dynamic = "force-dynamic";
const send = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(request: Request) {
  const key = process.env.LINE_KEY ?? "";
  if (key.length < 32 || !same(request.headers.get("authorization") ?? "", `Bearer ${key}`)) return send({ message: "Not allowed" }, 401);
  const settings = await settingsForCall(new URL(request.url).searchParams.get("line") ?? "");
  return settings ? send(settings) : send({ message: "Not found" }, 404);
}

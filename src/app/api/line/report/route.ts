import { after } from "next/server";
import { saveCall } from "@/lib/lines";
import { readCall } from "@/lib/phone";
import { signedBySarvam } from "@/lib/signature";

// Sarvam sends every finished call here. Only messages with Sarvam's signature are read.

const MOST = 1_000_000;
const send = (message: string, status = 200) => Response.json({ message }, { status });

async function readAtMost(request: Request, most: number) {
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = request.body?.getReader();
  for (let next = await reader?.read(); next && !next.done; next = await reader?.read()) {
    size += next.value.length;
    if (size > most) {
      await reader?.cancel();
      return null;
    }
    parts.push(next.value);
  }
  return Buffer.concat(parts).toString("utf8");
}

export async function POST(request: Request) {
  const body = await readAtMost(request, MOST);
  if (body === null) return send("Too long", 413);
  if (!signedBySarvam(process.env.SARVAM_WEBHOOK_SECRET ?? "", body, request.headers.get("sarvam-signature"), request.headers.get("sarvam-timestamp"))) return send("Not allowed", 401);
  let call = null;
  try {
    call = readCall(JSON.parse(body));
  } catch {}
  if (!call) return send("This could not be read", 400);
  const writeReport = await saveCall(call);
  // Sarvam gets its answer at once. If the report fails, it is tried again when the person opens the call.
  if (writeReport) after(writeReport);
  return send("Saved");
}

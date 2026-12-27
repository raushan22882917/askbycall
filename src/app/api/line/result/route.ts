import { after } from "next/server";
import { readAtMost } from "@/lib/body";
import { readOutcome } from "@/lib/dial";
import { saveOutcome } from "@/lib/realcalls";

// Sarvam tells us here how a call ended that the AI made. Each call has its own key, which only Sarvam was given.

const send = (message: string, status = 200) => Response.json({ message }, { status });

export async function POST(request: Request) {
  const body = await readAtMost(request, 1_000_000);
  if (body === null) return send("Too long", 413);
  let outcome = null;
  try {
    outcome = readOutcome(JSON.parse(body));
  } catch {}
  if (!outcome) return send("This could not be read", 400);
  const writeReport = await saveOutcome(outcome);
  if (writeReport === false) return send("Not allowed", 401);
  if (writeReport) after(writeReport);
  return send("Saved");
}

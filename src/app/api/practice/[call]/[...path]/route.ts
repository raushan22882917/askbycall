import { query } from "@/lib/db";
import { Busy, callAddress } from "@/lib/sarvam";
import { currentUser } from "@/lib/session";
import { isUuid } from "@/lib/validate";

const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Sarvam's browser library asks here for the call address. The rest of the path is ignored: our settings decide the agent. */
export async function GET(_: Request, { params }: { params: Promise<{ call: string }> }) {
  const user = await currentUser();
  if (!user) return reply({ error: "Log in first" }, 401);
  const { call } = await params;
  if (!isUuid(call)) return reply({ error: "Unknown call" }, 404);
  // Each call gets one address. A second request finds connected_at already set.
  const [row] = await query(
    `update practice_calls set connected_at = now()
      where id = $1 and user_id = $2 and connected_at is null and ended_at is null and started_at > now() - interval '1 minute' returning id`,
    [call, user.id],
  );
  if (!row) return reply({ error: "This call has already started or ended" }, 403);
  try {
    return reply(await callAddress());
  } catch (error) {
    await query("update practice_calls set ended_at = now() where id = $1", [call]);
    if (error instanceof Busy) return reply({ error: "All lines are busy" }, 429);
    console.error("Practice call could not start:", error instanceof Error ? error.message : "unknown error");
    return reply({ error: "The call could not start" }, 502);
  }
}

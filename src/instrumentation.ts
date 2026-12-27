/** Runs once when the server starts. Demo visitors are promised that their words are gone after one day, and calls that were set start at their time. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { forgetGuests } = await import("./lib/guest");
  const clean = () => forgetGuests().catch((error) => console.error("Guests were not deleted:", error instanceof Error ? error.message : "unknown error"));
  await clean();
  setInterval(clean, 15 * 60_000).unref();
  const { dialDue } = await import("./lib/realcalls");
  setInterval(() => void dialDue().catch((error) => console.error("Calls were not started:", error instanceof Error ? error.message : "unknown error")), 20_000).unref();
}

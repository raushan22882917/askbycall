/**
 * The browser tells us which Sarvam conversation belongs to its call. Sarvam puts the start time (India) inside the id,
 * such as 20261224/e02c407d-23:44:34-aw1e18f6, so an id from some other time is refused.
 */
export function belongsToCall(id: unknown, startedAt: Date, seconds = 90): id is string {
  const match = typeof id === "string" && /^(\d{4})(\d\d)(\d\d)\/[0-9a-z]{6,40}-(\d\d:\d\d:\d\d)-[0-9a-z]{4,40}$/i.exec(id);
  if (!match) return false;
  const began = Date.parse(`${match[1]}-${match[2]}-${match[3]}T${match[4]}+05:30`);
  return Math.abs(began - startedAt.getTime()) <= seconds * 1000;
}

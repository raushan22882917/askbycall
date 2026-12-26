import type { IconName } from "@/components/Icon";
import { day, LANGUAGES, recently, type IncomingReport, type Minutes, type OutgoingReport, type SessionDetail } from "./assistant";
import { clock } from "./lines";

type Report = IncomingReport | OutgoingReport;
export type Fact = [icon: IconName, name: string, value: string];

export const DID = { book: "Booked, in their words", change: "Changed, in their words", cancel: "Cancelled, in their words" };
export const booking = (report: OutgoingReport) => (report.agreed ? DID[report.agreed.action] : report.unasked ? "They did this without your permission" : "No confirmed booking");

/** What the AI found in the call. Only what was said is here, so some calls have few facts. */
export function facts(r: Report): Fact[] {
  const all: [IconName, string, string | null][] = r.kind === "incoming"
    ? [["person", "Caller", r.caller_name], ["building", "From", r.organization], ["call", "Number", r.caller_phone], ["info", "Reason", r.reason], ["chat", "Message", r.message],
      ["calendar", "When", r.when], ["rupee", "Amount", r.amount], ["check", "They will", r.commitment]]
    : [["clock", "Available", r.availability], ["calendar", "When", r.when], ["rupee", "Price", r.price], ["note", "Also said", r.extra], ["info", "You decide", r.needs_you],
      ["arrow", "Next step", r.next], ["bell", "Follow up", r.follow_up_date && day(r.follow_up_date)]];
  return all.filter((fact): fact is Fact => !!fact[2]);
}

/** The points worth reading first. A question without an answer is shown as open. */
export const takeaways = (r: Report): { text: string; about?: string; open?: boolean }[] =>
  r.kind === "incoming"
    ? [r.message ?? r.reason, r.commitment].filter((text) => !!text).map((text) => ({ text: text! }))
    : r.answers.map(({ question, answer }) => ({ text: answer ?? "Not answered", about: question, open: !answer }));

export const spoken = (language: string) => LANGUAGES.find(([key]) => key === language)?.[1] ?? language;
export const nameOf = (talk: SessionDetail) => (talk.report?.kind === "incoming" ? talk.report.caller_name ?? talk.report.organization : talk.contact) ?? "Unknown caller";

/** The minutes as plain text, to send or save. */
export function minutesText(talk: SessionDetail, m: Minutes) {
  const part = (title: string, items: string[]) => items.length > 0 && `\n${title}\n${items.map((item) => `- ${item}`).join("\n")}`;
  const tasks = (who: "you" | "them") => m.tasks.filter((task) => task.who === who).map((task) => task.text + (task.due_on ? ` (${day(task.due_on)})` : ""));
  return [
    `Meeting minutes: ${m.title || nameOf(talk)}`, `${nameOf(talk)}, ${recently(talk.started_at)}, ${clock(talk.seconds ?? 0)}`,
    part("Discussed", m.points), part("Decided", m.decisions.map((item) => item.text)), part("My tasks", tasks("you")), part(`Tasks for ${nameOf(talk)}`, tasks("them")), part("Still open", m.open),
    "\nWritten by AI from the words of the call.",
  ].filter(Boolean).join("\n");
}

/** The report as plain text, to send or save. */
export function asText(talk: SessionDetail, task: string) {
  const report = talk.report!;
  const points = takeaways(report).map(({ text, about }) => `- ${about ? `${about} ` : ""}${text}`);
  return [
    `AskByCall summary: ${nameOf(talk)}`,
    `${talk.kind === "incoming" ? "Incoming" : "Outgoing"} ${talk.real ? "call" : "test call"}, ${recently(talk.started_at)}, ${clock(talk.seconds ?? 0)}, ${spoken(talk.language)}`,
    task && `Task: ${task}`,
    `\n${report.summary}`,
    points.length > 0 && `\nKey points\n${points.join("\n")}`,
    `\nDetails\n${[...(report.kind === "outgoing" ? [`Booking: ${booking(report)}`] : []), ...facts(report).map(([, name, value]) => `${name}: ${value}`)].join("\n") || "None"}`,
    report.check.length > 0 && "\nSome details could not be matched to the words of the call. Please check them.",
    "\nWritten by AI from the words of the call.",
  ].filter(Boolean).join("\n");
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteAnswered } from "@/app/actions";
import { ReportActions } from "@/components/ReportActions";
import { ReminderList } from "@/components/ReminderList";
import { finishSession, getSession } from "@/lib/agents/sessions";
import type { Report, Said } from "@/lib/agents/types";
import { KINDS, length, type CallKind } from "@/lib/figures";
import { query } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { isUuid, todayInIndia } from "@/lib/validate";

export const metadata: Metadata = { title: "Call" };

type Call = { from: string | null; contact: string | null; seconds: number | null; report: Report | null; lines: Said[]; reminders: { id: string; content: string; due_on: string | null; done: boolean }[] };
const STATUS = { done: "Done", partly: "Partly done", not_done: "Not done", no_answer: "No answer" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const [found] = isUuid(id) ? await query<{ at: string; day: string; kind: CallKind; running: boolean }>(
    `select to_char(started_at at time zone 'Asia/Kolkata', 'FMDD Mon YYYY, FMHH12:MI AM') as at, to_char(started_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD') as day, ended_at is null as running,
            case when interaction_id is not null then 'phone' when kind = 'outgoing' then 'practice' else 'app' end as kind
       from call_sessions where id = $1 and user_id = $2`, [id, user.id]) : [];
  if (!found) notFound();
  // Writes the report now if it is missing. A talk that is still open on the phone must not be ended from here.
  const call = (await (found.running ? getSession(user, id) : finishSession(user, id))) as Call | { problem: string } | null;
  if (!call) notFound();
  const report = "problem" in call ? null : call.report;
  const facts: [string, string | null][] = !report || "problem" in call ? [] : report.kind === "incoming"
    ? [["Who called", report.caller_name], ["From", report.organization], ["Called from", call.from], ["Number they gave", report.caller_phone], ["Why", report.reason], ["Message", report.message], ["When", report.when], ["Amount", report.amount]]
    : [["Called", call.contact], ["When", report.when], ["Price", report.price], ["Available", report.availability], ["Also said", report.extra], ["Next", report.next], ["Needs you", report.needs_you]];
  const known = facts.filter(([, value]) => value);
  return (
    <main className="d-page d-one">
      <div>
        <Link href="/dashboard/history" className="back">All calls</Link>
        <h1>{found.at}</h1>
        <p className="meta">{KINDS[found.kind]}{found.kind === "phone" && !("problem" in call) && call.seconds !== null && `, ${length(call.seconds)}`}</p>
      </div>
      {"problem" in call ? <p className="notice" role="alert">{call.problem}</p> : !report ? <p className="empty">This talk is still open in the app. The report comes when it ends.</p> : (
        <section className="d-card d-report">
          {report.kind === "incoming" && report.urgency !== "normal" && <b className={`d-tag ${report.urgency}`}>{report.urgency === "urgent" ? "Urgent" : "Needs you soon"}</b>}
          {report.kind === "incoming" && report.spam && <b className="d-tag">Looks like a sales or scam call</b>}
          {report.kind === "outgoing" && <b className="d-tag">{STATUS[report.status]}</b>}
          <p className="lead" dir="auto">{report.summary}</p>
          {known.length > 0 && <dl className="facts">{known.map(([name, value]) => <div key={name}><dt>{name}</dt><dd dir="auto">{value}</dd></div>)}</dl>}
          {report.kind === "outgoing" && report.agreed?.sure !== undefined && <p className="hint">A second AI read the words that confirm this. It is {report.agreed.sure}% sure.</p>}
          {report.kind === "outgoing" && report.answers.length > 0 && <dl className="facts">{report.answers.map(({ question, answer }) => <div key={question}><dt dir="auto">{question}</dt><dd dir="auto">{answer ?? "Not answered"}</dd></div>)}</dl>}
          {report.kind === "incoming" && report.actions.length > 0 && <><h2>What to do</h2><ul className="steps">{report.actions.map((action) => <li key={action} dir="auto">{action}</li>)}</ul></>}
          {report.check.length > 0 && <p className="hint">Please check with them: {report.check.join(", ")}</p>}
          {!("problem" in call) && <ReportActions id={id} report={report} called={found.day} today={todayInIndia()} about={{ who: (report.kind === "incoming" ? report.caller_name ?? report.organization : call.contact) ?? "A caller", test: found.kind !== "phone" }} />}
        </section>
      )}
      {!("problem" in call) && call.reminders.length > 0 && (
        <section className="d-card"><h2>Reminders from this call</h2>
          <ReminderList rows={call.reminders.map((row) => ({ ...row, session_id: id, due: row.due_on && new Date(`${row.due_on}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }), late: false, today: false, who: null, urgent: false }))} />
        </section>
      )}
      {!("problem" in call) && call.lines.length > 0 && (
        <section className="d-card"><h2>Everything that was said</h2>
          <dl className="talk">{call.lines.map((line, i) => <div key={i}><dt>{line.speaker === "ai" ? "Your AI" : report?.kind === "outgoing" ? "They" : "Caller"}</dt><dd dir="auto">{line.content}{line.translation && <span className="meaning">{line.translation}</span>}</dd></div>)}</dl>
        </section>
      )}
      {!found.running && <form action={deleteAnswered}><input type="hidden" name="id" value={id} /><details className="d-delete"><summary>Delete this call</summary><p>The report, the words and its reminders are deleted. This cannot be undone.</p><button className="button danger">Delete call</button></details></form>}
    </main>
  );
}

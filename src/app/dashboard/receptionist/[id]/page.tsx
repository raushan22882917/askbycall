import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteAnswered } from "@/app/actions";
import { Header } from "@/components/Header";
import { finishSession } from "@/lib/agents/sessions";
import type { IncomingReport, Said } from "@/lib/agents/types";
import { query } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { isUuid } from "@/lib/validate";

export const metadata: Metadata = { title: "Answered call" };

type Call = { from: string | null; report: IncomingReport | null; lines: Said[] };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const [real] = isUuid(id) ? await query<{ at: string }>("select to_char(started_at at time zone 'Asia/Kolkata', 'FMDD Mon YYYY, FMHH12:MI AM') as at from call_sessions where id = $1 and user_id = $2 and interaction_id is not null", [id, user.id]) : [];
  if (!real) notFound();
  // Writes the report now if it could not be written after the call.
  const call = (await finishSession(user, id)) as Call | { problem: string };
  const report = "problem" in call ? null : call.report;
  const facts = report ? [["Who called", report.caller_name], ["From", report.organization], ["Called from", (call as Call).from], ["Number they gave", report.caller_phone], ["When", report.when], ["Amount", report.amount], ["Message", report.message]].filter(([, value]) => value) : [];
  return (
    <>
      <Header user={user} />
      <main className="wrap receptionist">
        <div>
          <Link href="/dashboard/receptionist" className="back">Your AI receptionist</Link>
          <h1>Call on {real.at}</h1>
        </div>
        {"problem" in call || !report ? <p className="notice" role="alert">{"problem" in call ? call.problem : "The report could not be written yet."}</p> : (
          <>
            <section>
              {report.urgency !== "normal" && <p className="state">{report.urgency === "urgent" ? "Urgent" : "Needs you soon"}</p>}
              <p className="lead" dir="auto">{report.summary}</p>
              {facts.length > 0 && <dl className="facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd dir="auto">{value}</dd></div>)}</dl>}
              {report.actions.length > 0 && <><h2>What to do</h2><ul className="steps">{report.actions.map((action) => <li key={action} dir="auto">{action}</li>)}</ul></>}
              {report.check.length > 0 && <p className="hint">Please check with the caller: {report.check.join(", ")}</p>}
            </section>
            {call.lines.length > 0 && (
              <section>
                <h2>Everything that was said</h2>
                <dl className="talk">{call.lines.map((line, i) => <div key={i}><dt>{line.speaker === "ai" ? "Your AI" : "Caller"}</dt><dd dir="auto">{line.content}{line.translation && <span className="meaning">{line.translation}</span>}</dd></div>)}</dl>
              </section>
            )}
          </>
        )}
        <form action={deleteAnswered}><input type="hidden" name="id" value={id} /><button className="textbutton danger">Delete this call</button></form>
      </main>
    </>
  );
}

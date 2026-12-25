import type { Metadata } from "next";
import Link from "next/link";
import { disconnectLine, requestLine } from "@/app/actions";
import { Header } from "@/components/Header";
import { ReceptionistForm } from "@/components/Receptionist";
import { getSettings } from "@/lib/agents/sessions";
import { query } from "@/lib/db";
import { myLine } from "@/lib/lines";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Receptionist" };

type Row = { id: string; at: string; from: string | null; summary: string | null; urgency: string | null };

export default async function Receptionist() {
  const user = await requireUser();
  const [line, { knowledge, wishes }, calls] = await Promise.all([
    myLine(user),
    getSettings(user),
    query<Row>(
      `select s.id, to_char(s.started_at at time zone 'Asia/Kolkata', 'FMDD Mon, FMHH12:MI AM') as at, s.context->>'from' as "from", e.summary, e.data->>'urgency' as urgency
         from call_sessions s left join extracted_information e on e.session_id = s.id
        where s.user_id = $1 and s.interaction_id is not null order by s.started_at desc limit 50`,
      [user.id],
    ),
  ]);
  return (
    <>
      <Header user={user} />
      <main className="wrap receptionist">
        <div>
          <h1>Your AI receptionist</h1>
          <p className="lead">It answers when you cannot, tells callers what you wrote here, and takes a message.</p>
        </div>

        <section aria-labelledby="line">
          <h2 id="line">Your number</h2>
          {line.state === "ready" ? (
            <>
              <p className="state good">Connected</p>
              <p className="line-number">{line.number}</p>
              <ol className="steps">
                <li>Call this number from any phone and talk to your AI.</li>
                <li>On your own phone, open the call settings and find call forwarding.</li>
                <li>Under “when unanswered”, enter the number above. Your callers still dial your own number.</li>
              </ol>
              <p className="hint">Your phone company may charge for forwarded calls. Before you disconnect here, switch the forwarding off.</p>
              <form action={disconnectLine}><button className="textbutton danger">Disconnect this number</button></form>
            </>
          ) : line.state === "asked" ? (
            <>
              <p className="state">You asked for a number</p>
              <p>We check each request ourselves, because real calls cost money. You will see the number here. Until then, fill in the rest of this page.</p>
              <form action={disconnectLine}><button className="textbutton">Cancel the request</button></form>
            </>
          ) : (
            <>
              <p>You get a number for your AI. Then you forward the calls you miss to it, and keep your own number.</p>
              <form action={requestLine}><button className="button">Ask for a number</button></form>
            </>
          )}
        </section>

        <section aria-labelledby="teach">
          <h2 id="teach">Teach your AI</h2>
          <ReceptionistForm saved={{ knowledge, wishes }} />
        </section>

        <section aria-labelledby="calls">
          <h2 id="calls">Calls it answered</h2>
          {calls.length === 0 ? <p>No calls yet.</p> : (
            <ol className="answered">
              {calls.map((call) => (
                <li key={call.id}>
                  <Link href={`/dashboard/receptionist/${call.id}`}>
                    <span className="meta">{call.at}{call.from && `, from ${call.from}`}{call.urgency === "urgent" && <b className="urgent"> Urgent</b>}</span>
                    <span dir="auto">{call.summary ?? "The report is being written"}</span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>
      </main>
    </>
  );
}

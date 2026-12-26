import type { Metadata } from "next";
import Link from "next/link";
import { disconnectLine, requestLine } from "@/app/actions";
import { ReceptionistForm } from "@/components/Receptionist";
import { RightNow } from "@/components/RightNow";
import { getSettings } from "@/lib/agents/sessions";
import { myLine } from "@/lib/lines";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Receptionist" };

export default async function Receptionist() {
  const user = await requireUser();
  const [line, { knowledge, wishes, status }] = await Promise.all([myLine(user), getSettings(user)]);
  return (
    <main className="d-page receptionist">
        <div>
          <h1>Your AI receptionist</h1>
          <p className="lead">It answers when you cannot, tells callers what you wrote here, and takes a message.</p>
        </div>

        <section aria-labelledby="now">
          <h2 id="now">Right now</h2>
          <p>Busy or away? The AI tells every caller this first, then takes a message.</p>
          <RightNow status={status} />
        </section>

        <section aria-labelledby="line">
          <h2 id="line">Your calls</h2>
          {line.state === "ready" ? (
            <>
              <p className="state good">Ready for calls</p>
              <p>You need no new number. Your callers still dial your own number.</p>
              <ol className="steps">
                <li>In the Android app, open Profile, then My Calls, and tap Connect.</li>
                <li>Allow what the app asks for, and choose your SIM.</li>
                <li>Now the calls you decline or miss go to your AI.</li>
              </ol>
              <p className="hint">Your phone company may charge for forwarded calls.{line.shared ? " This needs Android 10 or newer." : " Before you stop here, switch the forwarding off in the app."}</p>
              {!line.shared && <form action={disconnectLine}><button className="textbutton danger">Stop real calls</button></form>}
            </>
          ) : line.state === "asked" ? (
            <>
              <p className="state">We are checking your request</p>
              <p>We check each request ourselves, because real calls cost money. Until then, fill in the rest of this page.</p>
              <form action={disconnectLine}><button className="textbutton">Cancel the request</button></form>
            </>
          ) : (
            <>
              <p>Your AI takes the calls you miss, and you keep your own number.</p>
              <form action={requestLine}><button className="button">Ask for real calls</button></form>
            </>
          )}
        </section>

        <section aria-labelledby="teach">
          <h2 id="teach">Teach your AI</h2>
          <ReceptionistForm saved={{ knowledge, wishes }} />
        </section>

        <p><Link href="/dashboard/history?kind=phone">See the calls it answered</Link></p>
    </main>
  );
}

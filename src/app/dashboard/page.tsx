import type { Metadata } from "next";
import Link from "next/link";
import { CallList } from "@/components/CallList";
import { CallsChart } from "@/components/CallsChart";
import { DayPlanner } from "@/components/DayPlanner";
import { KeepFresh } from "@/components/DashNav";
import { ReminderList } from "@/components/ReminderList";
import { getSettings } from "@/lib/agents/sessions";
import { untilWords } from "@/lib/agents/handling";
import { getOverview } from "@/lib/dashboard";
import { change, RANGES, rangeName, readRange, toBars } from "@/lib/figures";
import { myLine } from "@/lib/lines";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Overview" };

const PARTS = ["Night, 12 to 6 AM", "Morning, 6 AM to 12", "Afternoon, 12 to 6 PM", "Evening, 6 PM to 12"];

/** A short list with thin bars, for numbers that only need comparing. */
function Ranked({ rows }: { rows: { key: string; name: string; count: number }[] }) {
  const most = Math.max(1, ...rows.map(({ count }) => count));
  return (
    <ul className="d-ranked">
      {rows.map(({ key, name, count }) => <li key={key}><span dir="auto">{name}</span><b>{count}</b><i aria-hidden="true"><i style={{ width: `${(count / most) * 100}%` }} /></i></li>)}
    </ul>
  );
}

export default async function Overview({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const range = readRange((await searchParams).days);
  const [all, line, { knowledge, status }] = await Promise.all([getOverview(user, range), myLine(user), getSettings(user)]);
  const { totals, longest, open } = all;
  const bars = toBars(all.daily, range);
  const anyCalls = bars.some(({ phone, app }) => phone || app);
  const waiting = all.urgent.length + all.reminders.length;
  const minutes = Math.round(totals.seconds / 60);
  const steps = [
    { done: line.state !== "none", text: line.state === "asked" ? "You asked for a number. We are checking it." : "Ask for a number for your AI", href: "/dashboard/receptionist" },
    { done: !!knowledge, text: "Teach it about your work", href: "/dashboard/receptionist#teach" },
    { done: all.hadCall, text: line.state === "ready" ? `Call ${line.number} and leave a message` : "Get your first call", href: "/dashboard/receptionist" },
  ];
  const ready = steps.every(({ done }) => done);

  return (
    <main className="d-page">
      <KeepFresh />
      <div className="d-head">
        <h1>Overview</h1>
        <nav className="d-range" aria-label="Time shown">
          {RANGES.map((days) => <Link key={days} href={days === 30 ? "/dashboard" : `/dashboard?days=${days}`} aria-current={days === range ? "true" : undefined} scroll={false}>{rangeName(days)}</Link>)}
        </nav>
      </div>

      {status && <p className="d-line"><span className="state good">Callers hear</span> <b dir="auto">{status.text}{status.until ? `, until ${untilWords(status.until)}` : ""}</b> <Link href="/dashboard/receptionist#now">Change</Link></p>}

      {ready && line.state === "ready" ? (
        <p className="d-line"><span className="state good">Your AI answers on</span> <b>{line.number}</b> <Link href="/dashboard/receptionist">Change what it says</Link></p>
      ) : (
        <section className="d-card d-setup" aria-labelledby="setup">
          <div><h2 id="setup">Set up your AI receptionist</h2><p>{steps.filter(({ done }) => done).length} of 3 done</p></div>
          <ol>{steps.map(({ done, text, href }) => <li key={text} data-done={done || undefined}><Link href={href}>{text}{done && <span className="sr"> (done)</span>}</Link></li>)}</ol>
        </section>
      )}

      <dl className="d-stats">
        <div><dt>Phone calls answered</dt><dd>{totals.calls}</dd><dd>{change(totals.calls, totals.calls_before, range)}</dd></div>
        <div><dt>Minutes it talked for you</dt><dd>{minutes}</dd><dd>{change(minutes, Math.round(totals.seconds_before / 60), range)}</dd></div>
        <div><dt>Callers who needed you soon</dt><dd>{totals.needs}</dd><dd>{change(totals.needs, totals.needs_before, range)}</dd></div>
        <div><dt>Open reminders</dt><dd>{open.count}</dd><dd className={open.late ? "urgent" : undefined}>{open.late ? `${open.late} late` : open.count ? "None is late" : "Nothing to follow up"}</dd></div>
      </dl>

      <div className="d-two">
        <section className="d-card" aria-labelledby="chart">
          <h2 id="chart">{range === 84 ? "Calls each week" : "Calls each day"}</h2>
          {anyCalls ? <CallsChart bars={bars} label={`Calls in the last ${rangeName(range)}`} /> : <p className="d-none">No calls in the last {rangeName(range)}. They will appear here by themselves.</p>}
        </section>
        <section className="d-card" aria-labelledby="needs">
          <div className="d-title"><h2 id="needs">Needs you</h2>{open.count > all.reminders.length && <Link href="/dashboard/reminders">All {open.count}</Link>}</div>
          {all.urgent.length > 0 && <CallList calls={all.urgent} />}
          {all.reminders.length > 0 && <ReminderList rows={all.reminders} />}
          {!waiting && <p className="d-none">Nothing is waiting for you.</p>}
          {(open.count > 0 || longest) && <DayPlanner />}
        </section>
      </div>

      {longest && (
        <section className="longest" aria-labelledby="longest">
          <p className="count">{longest.age === 0 ? <b className="today">Today</b> : <><b>{longest.age}</b> {longest.age === 1 ? "day" : "days"}</>}</p>
          <div>
            <h2 id="longest">{longest.age === 0 ? "A call you added today" : "The call you have put off the longest"}</h2>
            <p className="request" dir="auto">{longest.request}</p>
          </div>
          <Link href={`/dashboard/calls/${longest.id}`} className="button light">Practise</Link>
          <Link href="/dashboard/to-call" className="textbutton link">{longest.total === 1 ? "Open list" : `All ${longest.total}`}</Link>
        </section>
      )}

      <div className="d-two">
        <section className="d-card" aria-labelledby="recent">
          <div className="d-title"><h2 id="recent">Latest calls</h2>{all.recent.length > 0 && <Link href="/dashboard/history">All calls</Link>}</div>
          {all.recent.length ? <CallList calls={all.recent} /> : <p className="d-none">No calls yet.</p>}
        </section>
        <section className="d-card" aria-labelledby="when">
          <h2 id="when">When people call</h2>
          {all.times.length ? <Ranked rows={[1, 2, 3, 0].map((part) => ({ key: PARTS[part], name: PARTS[part], count: all.times.find((row) => row.part === part)?.count ?? 0 }))} /> : <p className="d-none">This fills up after the first phone call.</p>}
          {all.callers.length > 0 && <><h2 className="d-second">Who calls most</h2><Ranked rows={all.callers.map(({ number, who, count }) => ({ key: number, name: who ? `${who}, ${number}` : number, count }))} /></>}
        </section>
      </div>
    </main>
  );
}

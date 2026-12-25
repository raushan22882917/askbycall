import type { Metadata } from "next";
import Link from "next/link";
import { AddTask } from "@/components/AddTask";
import { DeleteTask } from "@/components/DeleteTask";
import { Header } from "@/components/Header";
import { query } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { todayInIndia } from "@/lib/validate";

export const metadata: Metadata = { title: "Calls" };

type Task = { id: string; request: string; age: number; since: string };

const days = (age: number) => (age === 1 ? "1 day" : `${age} days`);

export default async function Dashboard() {
  const user = await requireUser();
  const today = todayInIndia();
  const tasks = await query<Task>(
    `select id, request, greatest(0, $2::date - waiting_since) as age, to_char(waiting_since, 'FMDD Mon YYYY') as since
       from tasks where user_id = $1 order by waiting_since, created_at`,
    [user.id, today],
  );
  const [longest, ...rest] = tasks;
  const oldest = new Date(Date.parse(`${today}T00:00:00Z`) - 730 * 86_400_000).toISOString().slice(0, 10);
  return (
    <>
      <Header user={user} />
      <main className="wrap dash">
        <div className="dash-head">
          <h1>Calls</h1>
          <p>{tasks.length === 0 ? "Nothing waiting" : `${tasks.length} waiting`}. Practise a call with the AI now. The AI does not call real numbers for you yet.</p>
        </div>
        <AddTask today={today} oldest={oldest} />
        {!longest ? (
          <p className="empty">Think of the call you have put off the longest, and add it above.</p>
        ) : (
          <>
            <section className="longest" aria-labelledby="longest">
              <p className="count">{longest.age === 0 ? <b className="today">Today</b> : <><b>{longest.age}</b> {longest.age === 1 ? "day" : "days"}</>}</p>
              <div>
                <h2 id="longest">{longest.age === 0 ? "Added today" : "Waiting the longest"}</h2>
                <p className="request" data-request dir="auto">{longest.request}</p>
              </div>
              <Link href={`/dashboard/calls/${longest.id}`} className="button light">Practise</Link>
              <DeleteTask key={longest.id} id={longest.id} request={longest.request} />
            </section>
            {rest.length > 0 && (
              <ol className="ledger" aria-label="Other calls, longest wait first">
                {rest.map((task) => (
                  <li key={task.id}>
                    <p className="request" data-request dir="auto">{task.request}</p>
                    <p className="since">Since {task.since}</p>
                    <p className="age">{task.age === 0 ? "Today" : days(task.age)}</p>
                    <Link href={`/dashboard/calls/${task.id}`} className="textbutton link">Practise<span className="sr">: {task.request}</span></Link>
                    <DeleteTask id={task.id} request={task.request} />
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      </main>
    </>
  );
}

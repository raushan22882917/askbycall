"use client";

import Link from "next/link";
import { useOptimistic } from "react";
import { markReminder } from "@/app/actions";
import type { ReminderRow } from "@/lib/dashboard";

function Reminder({ row }: { row: ReminderRow }) {
  const [done, setDone] = useOptimistic(row.done);
  return (
    <li data-done={done || undefined}>
      <form action={async (form) => {
        setDone(!row.done);
        await markReminder(form);
      }}>
        <input type="hidden" name="id" value={row.id} />
        <input type="hidden" name="done" value={row.done ? "0" : "1"} />
        <button className="d-check" aria-pressed={done} aria-label={`Done: ${row.content}`}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
        </button>
      </form>
      <Link href={`/dashboard/history/${row.session_id}`}>
        <span dir="auto">{row.content}</span>
        <span className="meta">
          {row.urgent && !done && <b className="d-tag urgent">Urgent</b>}
          {row.due && <span className={row.late && !done ? "urgent" : undefined}>{row.late && !done ? `Late, was due ${row.due}` : row.today ? "Today" : `Due ${row.due}`}</span>}
          {row.who && <span dir="auto">{row.who}</span>}
        </span>
      </Link>
    </li>
  );
}

export function ReminderList({ rows }: { rows: ReminderRow[] }) {
  return <ul className="d-reminders">{rows.map((row) => <Reminder key={row.id} row={row} />)}</ul>;
}

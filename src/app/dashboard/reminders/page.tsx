import type { Metadata } from "next";
import { ReminderList } from "@/components/ReminderList";
import { getReminders, type ReminderRow } from "@/lib/dashboard";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Reminders" };

export default async function Reminders() {
  const { open, done } = await getReminders(await requireUser());
  const groups: [string, ReminderRow[]][] = [
    ["Late", open.filter((row) => row.late)],
    ["Today", open.filter((row) => row.today)],
    ["Coming up", open.filter((row) => row.due && !row.late && !row.today)],
    ["No date", open.filter((row) => !row.due)],
    ["Done", done],
  ];
  return (
    <main className="d-page d-one">
      <div className="d-head"><h1>Reminders</h1></div>
      {!open.length && <p className="empty">Nothing to follow up. When a caller asks you to do something, the AI writes it here.</p>}
      {groups.filter(([, rows]) => rows.length).map(([name, rows]) => <section key={name} className="d-card"><h2>{name}</h2><ReminderList rows={rows} /></section>)}
    </main>
  );
}

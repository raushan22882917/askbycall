import Link from "next/link";
import { logOut } from "@/app/actions";
import { DashNav } from "@/components/DashNav";
import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { query } from "@/lib/db";
import { requireUser } from "@/lib/session";
import "./dashboard.css";

// The menu around every page of the dashboard. Each page checks the login again itself.
export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [open] = await query<{ count: number }>("select count(*)::int as count from follow_up_reminders where user_id = $1 and done_at is null", [user.id]);
  return (
    <div className="d-shell">
      <header className="d-side">
        <Link href="/dashboard" className="wordmark"><Logo /></Link>
        <DashNav reminders={open.count} />
        <div className="d-me">
          <p><b>{user.first_name}</b><span>{user.email ?? user.phone}</span></p>
          <Link href="/dashboard/settings"><Icon name="settings" /><span>Settings</span></Link>
          <form action={logOut}><button><Icon name="logout" /><span>Log out</span></button></form>
        </div>
      </header>
      <div className="d-body">{children}</div>
    </div>
  );
}

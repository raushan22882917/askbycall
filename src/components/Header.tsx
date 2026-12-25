import Link from "next/link";
import { logOut } from "@/app/actions";
import { Logo } from "./Logo";
import type { User } from "@/lib/session";

export function Header({ user }: { user: User | null }) {
  return (
    <header className="header wrap">
      <Link href="/" className="wordmark"><Logo /></Link>
      <nav aria-label="Main">
        {user ? (
          <>
            <Link href="/dashboard" className="navlink">Calls</Link>
            <Link href="/dashboard/receptionist" className="navlink">Receptionist</Link>
            <Link href="/dashboard/settings" className="navlink">Settings</Link>
            <form action={logOut}><button className="navlink">Log out</button></form>
          </>
        ) : (
          <>
            <Link href="/demo" className="navlink">Try it</Link>
            <Link href="/login" className="navlink">Log in</Link>
            <Link href="/signup" className="button">Sign up</Link>
          </>
        )}
      </nav>
    </header>
  );
}

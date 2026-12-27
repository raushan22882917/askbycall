import Link from "next/link";
import { Logo } from "./Logo";
import { Button } from "./ui/button";

export function Header() {
  return (
    <header className="header wrap">
      <Link href="/" className="wordmark"><Logo /></Link>
      <nav aria-label="Main">
        <Link href="/demo" className="navlink">Watch a call</Link>
        <Button variant="outline" asChild><Link href="/#app">Get the app</Link></Button>
      </nav>
    </header>
  );
}

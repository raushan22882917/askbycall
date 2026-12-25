import Link from "next/link";
import { currentUser } from "@/lib/session";
import { Header } from "./Header";

/** Privacy and Terms pages. The words must match what the app really does, and the short copy in mobile/src/app/welcome/legal.tsx. */
export async function Legal({ title, parts }: { title: string; parts: readonly (readonly [string, string])[] }) {
  const user = await currentUser();
  const email = process.env.SUPPORT_EMAIL;
  return (
    <>
      <Header user={user} />
      <main className="wrap legal">
        <h1>{title}</h1>
        <p className="meta">AskByCall, last changed on 25 December 2026</p>
        {parts.map(([heading, text]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            <p>{text}</p>
          </section>
        ))}
        {email && (
          <section id="contact">
            <h2>Contact us</h2>
            <p>For any question, or to ask us to delete your data, write to <a href={`mailto:${email}`}>{email}</a></p>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}

export function Footer({ children }: { children?: React.ReactNode }) {
  return (
    <footer className="footer wrap">
      {children ?? <Link href="/">AskByCall home</Link>}
      <nav aria-label="Legal"><Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms of Service</Link></nav>
    </footer>
  );
}

import type { Metadata } from "next";
import { Legal } from "@/components/Legal";

export const metadata: Metadata = { title: "Delete your account", description: "How to delete your AskByCall account and what is removed." };
export const dynamic = "force-dynamic"; // The contact address comes from the server's settings.

/** Google Play asks for a public page like this. The words must match what deleting really does. */
const PARTS = [
  ["In the app", "Open Profile, then Privacy & Security, and tap Delete my account. We ask for your password, or for your Google login, so nobody else can do it."],
  ["On the website", "Log in, open Settings and press Delete my account."],
  ["If you cannot log in", "Write to the address on this page from the email you use for AskByCall, and ask us to delete your account."],
  ["What is deleted", "Your account and everything we saved about you in our database: your name, email, calls, plans, words, results, leads and reminders. The app also deletes the practice recordings on that phone. This cannot be undone."],
  ["What others may keep", "Sarvam AI runs the voice and keeps its own record of calls to a real AI phone number. Backups of our database can hold your data until we remove them."],
  ["Delete only some of it", "You can delete a single call, plan, lead or reminder without closing your account."],
] as const;

export default function DeleteAccount() {
  return <Legal title="Delete your account" parts={PARTS} />;
}

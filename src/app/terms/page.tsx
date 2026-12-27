import type { Metadata } from "next";
import { Legal } from "@/components/Legal";

export const metadata: Metadata = { title: "Terms of Service", description: "The simple rules for using AskByCall." };
export const dynamic = "force-dynamic";

const PARTS = [
  ["What AskByCall does", "You tell it about a call you are putting off. It writes a plan, and you can practice that call with an AI voice. Two AI assistants can also take messages for you and ask questions for you, as a test, in the app and on the Try it page. It does not ring real phones today."],
  ["Your account", "Use your own email and keep your password private. You can delete your account at any time in the app, under Profile."],
  ["Your AI credit", "AI work uses credit from the wallet in the app. New accounts get some credit as a gift. The wallet shows the price of each use and what was used. You can use the credit only for AI work in AskByCall. It cannot be sent to others. Money you added and did not use can be returned, as our Refund Policy on the website says."],
  ["Use it fairly", "Do not use it to cheat, threaten or trouble anyone, or to pretend to be someone else."],
  ["Check what the AI says", "The AI can make mistakes. Check important things, like prices, dates and medical or legal matters, yourself."],
  ["An early version", "AskByCall is new. It may change or stop working at times, so do not depend on it for anything urgent."],
] as const;

export default function Terms() {
  return <Legal title="Terms of Service" parts={PARTS} />;
}

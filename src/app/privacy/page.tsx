import type { Metadata } from "next";
import { Legal } from "@/components/Legal";

export const metadata: Metadata = { title: "Privacy Policy", description: "What AskByCall saves about you, who helps us, and how to delete it." };
export const dynamic = "force-dynamic"; // The contact address comes from the server's settings.

const PARTS = [
  ["What we save", "Your first name, email, calls, plans, the text of practice and assistant calls, their results and reminders. Your password is saved only in a scrambled form that we cannot read."],
  ["If you log in with Google", "Google gives us your name, email address and Google account number. We use them only to create your account and log you in. We never see your Google password, and we do not ask for your Gmail, contacts or files. We do not sell this information, use it for ads, or give it to the AI, except your first name, which the AI says when it speaks for you."],
  ["Your recordings", "In the app, the sound of a practice call is saved only on your phone. We do not keep it on our server. The sound of a talk with an assistant is not saved at all, only the words."],
  ["Who helps us", "Sarvam AI writes the plans and results, and runs the voice in practice and assistant calls. It receives your first name, your request, your plan and your voice during the call."],
  ["Who can see your calls", "Other users cannot see your calls. The owner of AskByCall runs the server and can open saved text when it is needed to fix a problem."],
  ["Cookies", "The website uses one cookie, to keep you logged in. There are no ad or tracking cookies."],
  ["Deleting", "Deleting a call removes its plan, text and result. Deleting your account in Settings removes everything we saved about you in our database, including what Google gave us."],
] as const;

export default function Privacy() {
  return <Legal title="Privacy Policy" parts={PARTS} />;
}

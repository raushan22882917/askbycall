import type { Metadata } from "next";
import { Legal } from "@/components/Legal";

export const metadata: Metadata = { title: "Privacy Policy", description: "What AskByCall saves about you, who helps us, and how to delete it." };
export const dynamic = "force-dynamic"; // The contact address comes from the server's settings.

const PARTS = [
  ["What we save", "Your first name, email, calls, plans, the text of practice and assistant calls, their results, minutes and reminders. If a caller wants to buy from you, we also keep a lead: the name, number and wish they said. You can delete it at any time. Your password is saved only in a scrambled form that we cannot read."],
  ["If you log in with Google", "Google gives us your name, email address and Google account number. We use them only to create your account and log you in. We never see your Google password, and we do not ask for your Gmail, contacts or files. We do not sell this information, use it for ads, or give it to the AI, except your first name, which the AI says when it speaks for you."],
  ["Your recordings", "In the app, the sound of a practice call is saved only on your phone. We do not keep it on our server. The sound of a talk with an assistant is not saved at all, only the words."],
  ["If your AI receptionist has a real phone number", "We save what you write for it, and for each call the caller's number, the words and a short report. Only you see them. The AI tells every caller that it is an AI and that the call may be recorded. If a caller does not want notes, we delete the words. Sarvam AI runs these calls and keeps its own record of them. It also receives what you wrote for your receptionist."],
  ["If you switch on Calls on your SIM", "Android tells the app the number and time of each incoming call. The app keeps this list for 30 days on your phone only, and removes it when you log out. We never get this list on our server. The app does not answer or record these calls. It declines them only while you are busy and chose to send them to your AI. If you tap Connect, the app sends a code to your phone company that forwards the calls you do not take. For this it asks for the phone permission. It uses that for nothing else. With the shared AI number, your phone also tells our server the number that is ringing you, so the AI knows the call is yours. We save it only in a scrambled form and delete it after about 10 minutes. If you add your AI to a call yourself, that call is saved like other calls of your AI number. Ask the other person first."],
  ["When your AI rings you", "In the app, your AI can ring you when a call is finished, tell you the result and ask what to do next. We save the words of that talk and what you decided, not the sound. To know when to ring, your phone asks our server with a key that can do nothing else. On a locked phone it shows no names and no results. You can switch this off in your Profile."],
  ["The demo without an account", "On the Try it page we save your request, your plan and the words of the talk, so we can write the report. One cookie keeps them apart from other visitors. We delete them after one day, or at once when you press Delete this talk. The sound is not saved. To keep the demo fair, we count its use for each network with a scrambled address that we cannot read, for one day."],
  ["Who helps us", "Sarvam AI writes the plans and results, and runs the voice in practice and assistant calls. It receives your first name, your request, your plan and your voice during the call."],
  ["What you teach your AI", "We save the notes you say, type or add from a file, and who may hear each one. Sarvam AI sorts them and receives the ones a caller may hear. Your AI uses a note only after you approve it. For a trusted contact we save the name and number that you choose from your phone. We never read the rest of your contacts. You can delete each note and contact at any time. Do not add passwords, codes, ID numbers or bank details."],
  ["Price lists and menus you add", "When you let the AI read a photo or PDF, we send the file to Sarvam AI without its name and do not keep it. Sarvam AI deletes it after about 8 days. We save only the text, after you check it and press Save. Our own server reads Word and text files, and does not keep them. Do not add papers with ID numbers or bank details."],
  ["Who can see your calls", "Other users cannot see your calls. The owner of AskByCall runs the server and can open saved text when it is needed to fix a problem."],
  ["Cookies", "The website has no login. It uses one cookie, only for the demo. There are no ad or tracking cookies."],
  ["Deleting", "Deleting a call removes its plan, text and result. Deleting your account in the app, under Profile, removes everything we saved about you in our database, including what Google gave us."],
] as const;

export default function Privacy() {
  return <Legal title="Privacy Policy" parts={PARTS} />;
}

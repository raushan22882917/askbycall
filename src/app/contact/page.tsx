import type { Metadata } from "next";
import { Legal } from "@/components/Legal";

export const metadata: Metadata = { title: "About and contact", description: "What AskByCall is, who runs it and how to reach us." };
export const dynamic = "force-dynamic"; // The name and the addresses come from the server's settings.

export default function Contact() {
  const name = process.env.BUSINESS_NAME, address = process.env.BUSINESS_ADDRESS;
  const parts: [string, string][] = [
    ["About AskByCall", "AskByCall is an Android app from India for people who put off phone calls. It plans the call with you, lets you practice it with an AI voice, and gives you an AI assistant that takes messages and writes a short report. The AI always says that it is an AI."],
    ...(name ? [["Who runs it", address ? `${name}, ${address}` : name] as [string, string]] : []),
    ["When you write to us", "Use the email of your AskByCall account, so we can find it. For a payment, add the date and the amount. Never send a password, OTP, card number or UPI PIN. We answer within 3 working days."],
  ];
  return <Legal title="About and contact" parts={parts} />;
}

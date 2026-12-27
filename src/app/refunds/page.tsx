import type { Metadata } from "next";
import { Legal } from "@/components/Legal";

export const metadata: Metadata = { title: "Refund Policy", description: "When money you added to AskByCall is returned, and how to ask." };
export const dynamic = "force-dynamic"; // The contact address comes from the server's settings.

const PARTS = [
  ["In short", "Money you added and did not use can be returned if you ask within 30 days of the payment. AskByCall has no subscription, so there is nothing to cancel and we never charge you again by ourselves."],
  ["What we return", "The part of your payment that is still in your wallet. The free gift is used first, then the money you added. We do not take a fee for a refund."],
  ["What we do not return", "Credit that the AI has already used, and the free gift. A gift is only for trying AskByCall and is never paid out."],
  ["If something went wrong", "If you paid twice, if the wrong amount was taken, or if you were charged for AI work that failed because of us, write to us within 90 days. We check it and return that money, even if your wallet is empty."],
  ["If you paid and your wallet did not change", "Open Wallet & Usage in the app again after a few minutes. If the money is still missing, write to us with the date and the amount. If your bank took the money but the payment failed, it normally comes back by itself."],
  ["How to ask", "Write to the address below from the email you use for AskByCall. Tell us the date and the amount of the payment. Never send a card number, UPI PIN, password or OTP. We do not need them."],
  ["How long it takes", "We answer within 3 working days. When we agree, we send the refund through Razorpay to the card, bank account or UPI you paid with. Razorpay says this normally takes 5 to 7 working days. The money leaves your wallet when we send the refund."],
  ["Before you delete your account", "Ask for your refund first. After an account is deleted we can no longer see which payment was yours."],
] as const;

export default function Refunds() {
  return <Legal title="Refund Policy" parts={PARTS} />;
}

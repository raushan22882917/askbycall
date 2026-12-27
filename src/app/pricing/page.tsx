import type { Metadata } from "next";
import { Legal } from "@/components/Legal";
import { LEAST, MOST, PRICES, RUPEE, type Service } from "@/lib/wallet/prices";
import { offer } from "@/lib/wallet/wallet";

export const metadata: Metadata = { title: "Prices", description: "What AI work costs in AskByCall. You pay only for what you use." };
export const dynamic = "force-dynamic"; // The prices come from the same list and settings that the wallet uses.

const rupees = (value: number) => `₹${value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function Pricing() {
  const { on, gift, times } = offer();
  if (!on) return <Legal title="Prices" parts={[["Free now", "AskByCall costs nothing in this test version."]]} />;

  const each = (service: Service, units: number) => rupees((PRICES[service] as number) * units * times / RUPEE);
  const words = (service: "talk" | "backup" | "judge") => {
    const [asked, known, answered] = PRICES[service].map((price) => rupees(price * times));
    return answered === rupees(0) ? asked : `${asked} read, ${known} read again, ${answered} written`;
  };
  const rows = [
    ["A phone call to your AI number, or a real call it makes for you", "each started minute", rupees(((PRICES.agent + 2 * PRICES.phone) * times) / RUPEE)],
    ["AI voice, when it speaks in the app", "1,000 letters", each("voice", 1000)],
    ["Listening to you in a call", "1 minute", each("ears", 60)],
    ["Writing down what you say in a box", "1 minute", each("dictate", 60)],
    ["Translation", "1,000 letters", each("translate", 1000)],
    ["Reading a photo or PDF", "1 page", each("paper", 1)],
    ["Thinking, talking and reports", "1 million tokens", words("talk")],
    ["Second check of an answer", "1 million tokens", words("judge")],
    ["Spare AI model, only if the first one is busy", "1 million tokens", words("backup")],
  ];
  const parts = [
    ["An example", `A short AI call in the app, with its report, cost about ${rupees(1.2 * times)} in our own test. A longer talk costs more.`],
    ["Start free", gift ? `Each new account gets ₹${gift} of AI credit once. The demo on this website is free too.` : "The demo on this website is free."],
    ["Adding money", `You choose an amount from ₹${LEAST} to ₹${MOST.toLocaleString("en-IN")} in the app and pay through Razorpay. You pay exactly that amount, and all of it goes into your wallet. There is no subscription.`],
    ["What is free", "Looking at your old calls and reports, and AI work that gives you no answer because it failed. A call that has started is not stopped when your credit ends, so your wallet can go a little below zero."],
    ["See every use", "Wallet & Usage in the app shows each use, how much AI it needed and its price. If our prices change, this page shows the new ones."],
  ] as const;
  return (
    <Legal title="Prices" parts={parts}>
      <p>You pay only for the AI work you use. It is taken from the wallet in the app.</p>
      <table className="prices">
        <thead><tr><th scope="col">AI work</th><th scope="col">Price</th></tr></thead>
        <tbody>{rows.map(([what, unit, price]) => <tr key={what}><th scope="row">{what}<small>{unit}</small></th><td>{price}</td></tr>)}</tbody>
      </table>
      <p className="meta">A token is a small piece of a word.</p>
    </Legal>
  );
}

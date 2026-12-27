import { isUuid } from "@/lib/validate";
import { publicKey } from "@/lib/wallet/razorpay";
import { getBill } from "@/lib/wallet/wallet";
import { payPage } from "../page-html";

// The app opens this page in the phone's browser, because UPI apps open from there. It shows an amount and no name.

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bill = isUuid(id) ? await getBill(id) : undefined;
  if (!bill) return payPage("This payment was not found", "No money was taken. Start again in the app.", { back: true }, 404);
  const rupees = bill.paise / 100;
  if (bill.status === "paid") return payPage(`₹${rupees} is in your wallet`, "You can go back to the app.", { back: true });
  if (bill.old) return payPage("This payment is too old", "No money was taken here. Start again in the app.", { back: true }, 410);
  const options = { key: publicKey(), order_id: bill.order_id, amount: bill.paise, currency: "INR", name: "AskByCall", description: "AI credit", theme: { color: "#1d65e5" } };
  return payPage(`Add ₹${rupees} to your wallet`, "Razorpay takes the payment. AskByCall never sees your card or UPI PIN.", {
    button: `Pay ₹${rupees}`,
    note: bill.test ? "Test mode: no real money moves." : "This credit is only for AI work in AskByCall.",
    script: (nonce) => `<script nonce="${nonce}" src="https://checkout.razorpay.com/v1/checkout.js"></script><script nonce="${nonce}">
const button=document.getElementById("pay"),text=document.getElementById("t");
button.onclick=()=>{ if(!window.Razorpay){text.textContent="The payment window could not load. Check your internet and open this page again.";return}
new Razorpay({...${JSON.stringify(options)},callback_url:location.origin+"/pay/${id}/done",redirect:true}).open() };
</script>`,
  });
}

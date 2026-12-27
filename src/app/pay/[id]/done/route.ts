import { isUuid } from "@/lib/validate";
import { signedPayment } from "@/lib/wallet/razorpay";
import { getBill, settle } from "@/lib/wallet/wallet";
import { payPage } from "../../page-html";

// Razorpay sends the browser here after a payment.

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bill = isUuid(id) ? await getBill(id) : undefined;
  if (!bill) return payPage("This payment was not found", "Go back to the app and look at your wallet.", { back: true }, 404);
  const form = Number(request.headers.get("content-length") ?? 0) < 20_000 ? await request.formData().catch(() => null) : null;
  if (bill.status !== "paid" && !signedPayment(bill.order_id, form?.get("razorpay_payment_id"), form?.get("razorpay_signature"))) return payPage("The payment did not go through", "Nothing was added to your wallet. If money left your bank, your bank or Razorpay sends it back.", { back: true }, 400);
  const state = await settle(bill).catch(() => "waiting" as const);
  return state === "paid"
    ? payPage(`₹${bill.paise / 100} is in your wallet`, "You can go back to the app.", { back: true })
    : payPage("Your payment is being checked", "The money comes into your wallet as soon as Razorpay confirms it. You can go back to the app.", { back: true });
}
/** Someone opened or reloaded the address by hand. */
export const GET = async (_: Request, { params }: { params: Promise<{ id: string }> }) => new Response(null, { status: 303, headers: { location: `/pay/${encodeURIComponent((await params).id)}` } });

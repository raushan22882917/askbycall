import { signedMessage } from "@/lib/wallet/razorpay";
import { settleOrder, takeRefund } from "@/lib/wallet/wallet";

// Razorpay tells us here about payments and refunds. Its message only wakes us up: the amounts are read from Razorpay itself.

const send = (message: string, status = 200) => Response.json({ message }, { status });
const ID = /^(order|pay)_\w{6,40}$/;

export async function POST(request: Request) {
  if (!(Number(request.headers.get("content-length") ?? NaN) <= 100_000)) return send("Too long", 413);
  const body = await request.text();
  if (!signedMessage(body, request.headers.get("x-razorpay-signature"))) return send("Not allowed", 401);
  let order: unknown, payment: unknown, event: unknown;
  try {
    const sent = JSON.parse(body);
    event = sent.event;
    order = sent.payload?.order?.entity?.id ?? sent.payload?.payment?.entity?.order_id;
    payment = sent.payload?.refund?.entity?.payment_id;
  } catch {
    return send("This could not be read", 400);
  }
  // An error here makes Razorpay send the message again later.
  if (typeof event === "string" && event.startsWith("refund.") && typeof payment === "string" && ID.test(payment)) await takeRefund(payment);
  else if ((event === "order.paid" || event === "payment.captured") && typeof order === "string" && ID.test(order)) await settleOrder(order);
  return send("Thank you");
}

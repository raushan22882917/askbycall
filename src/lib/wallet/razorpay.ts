import "server-only";
import { createHmac } from "node:crypto";
import { same } from "../signature";

// Razorpay takes the money. The card or UPI details go to Razorpay only, never to us.

const id = () => process.env.RAZORPAY_KEY_ID ?? "";
const secret = () => process.env.RAZORPAY_KEY_SECRET ?? "";
/** Only a test may talk to a pretend Razorpay. */
const API = process.env.NODE_ENV !== "production" && process.env.RAZORPAY_API ? process.env.RAZORPAY_API : "https://api.razorpay.com/v1";

export const canPay = () => /^rzp_(test|live)_\w+$/.test(id()) && !!secret();
/** With a test key no real money moves. */
export const isTest = () => !id().startsWith("rzp_live_");
/** This one is public. The payment page needs it. */
export const publicKey = id;

async function razorpay<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    method: body ? "POST" : "GET",
    headers: { authorization: `Basic ${Buffer.from(`${id()}:${secret()}`).toString("base64")}`, ...(body && { "content-type": "application/json" }) },
    body: body && JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Razorpay answered ${response.status}`);
  return response.json();
}

export type Order = { id: string; amount: number; amount_paid: number; currency: string; status: string };
export type Payment = { id: string; order_id: string; amount: number; currency: string; status: string; amount_refunded: number };

export const createOrder = (paise: number, receipt: string) => razorpay<Order>("/orders", { amount: paise, currency: "INR", receipt });
export const readOrder = (order: string) => razorpay<Order>(`/orders/${encodeURIComponent(order)}`);
export const readPayments = async (order: string) => (await razorpay<{ items: Payment[] }>(`/orders/${encodeURIComponent(order)}/payments`)).items;
export const readPayment = (payment: string) => razorpay<Payment>(`/payments/${encodeURIComponent(payment)}`);

/** The newest refunds of the whole account. Some may belong to another product of the owner. */
export const readRefunds = async () => (await razorpay<{ items: { payment_id: string }[] }>("/refunds?count=100")).items;

const signed = (text: string, key: string, signature: unknown) => !!key && typeof signature === "string" && same(signature, createHmac("sha256", key).update(text).digest("hex"));
/** The phone comes back from Razorpay with this. The order is our own copy, not what the phone says. */
export const signedPayment = (order: string, payment: unknown, signature: unknown, key = secret()) => typeof payment === "string" && signed(`${order}|${payment}`, key, signature);
export const signedMessage = (body: string, signature: unknown, key = process.env.RAZORPAY_WEBHOOK_SECRET ?? "") => signed(body, key, signature);

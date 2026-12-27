import "server-only";
import { oneAtATime, query } from "../db";
import { measured, type Meter } from "./meter";
import { cleanRupees, costOfAll, LEAST, MOST, PACKS, priceOf, RUPEE, totals, type Feature, type Used } from "./prices";
import { canPay, createOrder, isTest, readOrder, readPayment, readPayments, readRefunds } from "./razorpay";

// A person's prepaid money for AI work in this app. It cannot be sent to anyone. Unused money goes back only as a refund to the way it was paid.

type Owner = { id: string };
const LOCK = 7005;
const PAISA = RUPEE / 100;
const number = (name: string, usual: number, most: number) => {
  const set = Number(process.env[name] || NaN);
  return set >= 0 && set <= most ? set : usual;
};
/** Off until the owner switches it on. Then the app is free and only counts. */
export const isOn = () => process.env.WALLET === "on";
/** How many times Sarvam's price a person pays. Never less than what we pay. */
const times = () => Math.max(1, number("WALLET_TIMES", 2, 20));
const gift = () => number("WALLET_GIFT", 100, 500) * RUPEE;
/** Enough for about one more minute, so a call does not stop at its first word. */
const ENOUGH = 2 * RUPEE;
/** For the public price page. */
export const offer = () => ({ on: isOn(), gift: gift() / RUPEE, times: times() });

type Run = typeof query;
type Entry = { ref: string; kind: "gift" | "recharge" | "use" | "refund"; feature?: Feature; amount: number; cost?: number; used?: Used[]; once?: boolean };

/** The only place where a balance changes. The row and the balance are written together or not at all. */
async function write(run: Run, user: string, { ref, kind, feature, amount, cost = 0, used = [], once }: Entry) {
  const [row] = await run(
    `with entry as (
       insert into wallet_entries (user_id, ref, kind, feature, amount, cost, used) select $1, $2, $3, $4, $5, $6, $7::jsonb where exists (select 1 from users where id = $1)
       on conflict (user_id, ref) do ${once ? "nothing" : "update set amount = wallet_entries.amount + excluded.amount, cost = wallet_entries.cost + excluded.cost, used = wallet_entries.used || excluded.used, updated_at = now()"}
       returning 1)
     insert into wallets (user_id, balance) select $1, $5 from entry
     on conflict (user_id) do update set balance = wallets.balance + $5, updated_at = now() returning 1`,
    [user, ref, kind, feature ?? null, amount, cost, JSON.stringify(used)],
  );
  return !!row;
}

const welcome = async (user: Owner) => { if (isOn() && gift()) await write(query, user.id, { ref: "welcome", kind: "gift", amount: gift(), once: true }); };

async function balanceOf(user: Owner) {
  await welcome(user);
  const [row] = await query<{ balance: string }>("select balance from wallets where user_id = $1", [user.id]);
  return Number(row?.balance ?? 0);
}

export const EMPTY = { problem: "Your AI credit is used up. Open Profile, then Wallet." };
export async function hasCredit(user: Owner) {
  if (!isOn()) return true;
  void askRazorpay();
  return (await balanceOf(user)) >= ENOUGH;
}

/** Runs AI work for a person and takes its price from their wallet. A failed answer is free for them. The numbers are kept also while the wallet is off. */
export const metered = <T>(user: Owner, feature: Feature, ref: string | null, run: () => Promise<T>) => {
  const alone = crypto.randomUUID();
  return measured(ref, run, (meter: Meter, used) => {
    const cost = costOfAll(used);
    return write(query, user.id, { ref: `${feature}:${meter.ref ?? alone}`, kind: "use", feature, amount: isOn() && !meter.failed ? -priceOf(cost, times()) : 0, cost, used })
      .catch((error) => console.error("Wallet entry failed:", error instanceof Error ? error.message : "unknown error"));
  });
};

const paisa = (money: number) => Math.round(money / PAISA) / 100;

export async function getWallet(user: Owner) {
  const on = isOn();
  if (on && canPay()) {
    void askRazorpay();
    // Someone may have paid and closed the browser before it came back to us.
    await settleOpen(await query<Bill>(`select ${BILL} from payments where user_id = $1 and status = 'created' and created_at > now() - interval '3 days' order by created_at desc limit 5`, [user.id]));
  }
  const balance = await balanceOf(user);
  const rows = await query<{ id: string; kind: Entry["kind"]; feature: Feature | null; amount: string; used: unknown; at: string }>("select id, kind, feature, amount, used, updated_at as at from wallet_entries where user_id = $1 order by updated_at desc limit 50", [user.id]);
  const month = await query<{ feature: Feature; amount: string; times: number }>("select feature, sum(-amount) as amount, count(*)::int as times from wallet_entries where user_id = $1 and kind = 'use' and updated_at > now() - interval '30 days' group by feature order by sum(cost) desc", [user.id]);
  return {
    on, pays: canPay(), test: isTest(), balance: paisa(balance), low: on && balance < ENOUGH, packs: PACKS, least: LEAST, most: MOST,
    month: month.map(({ feature, amount, times: count }) => ({ feature, spent: paisa(Number(amount)), times: count })),
    entries: rows.map(({ id, kind, feature, amount, used, at }) => ({ id, kind, feature, amount: paisa(Number(amount)), used: totals(used), at })),
  };
}

// ---- Adding money ----

export async function startPayment(user: Owner, rupees: unknown) {
  if (!isOn() || !canPay()) return { problem: "Adding money is not open yet." };
  const amount = cleanRupees(rupees);
  if (!amount) return { problem: `Choose an amount from ₹${LEAST} to ₹${MOST}.` };
  const [{ open }] = await query<{ open: number }>("select count(*)::int as open from payments where user_id = $1 and created_at > now() - interval '1 hour'", [user.id]);
  if (open >= 20) return { problem: "You have tried many times. Please wait an hour." };
  const id = crypto.randomUUID();
  try {
    const order = await createOrder(amount * 100, id);
    await query("insert into payments (id, user_id, order_id, paise, test) values ($1, $2, $3, $4, $5)", [id, user.id, order.id, amount * 100, isTest()]);
    return { id, page: `/pay/${id}` };
  } catch (error) {
    console.error("Order failed:", error instanceof Error ? error.message : "unknown error");
    return { problem: "The payment could not start. No money was taken. Please try again." };
  }
}

export type Bill = { id: string; user_id: string | null; order_id: string; paise: number; status: "created" | "paid"; test: boolean; old: boolean };
const BILL = "id, user_id, order_id, paise, status, test, created_at < now() - interval '1 hour' as old";
export const getBill = async (id: string) => (await query<Bill>(`select ${BILL} from payments where id = $1`, [id]))[0];

/**
 * Adds the money once Razorpay itself says that the order is paid. The phone, the page and Razorpay's message can all ask for this,
 * in any order and many times: only the first one that finds the order paid adds the money.
 */
export async function settle(bill: Bill): Promise<"paid" | "waiting"> {
  if (bill.status === "paid") return "paid";
  const order = await readOrder(bill.order_id);
  if (order.id !== bill.order_id || order.status !== "paid" || order.currency !== "INR" || order.amount !== bill.paise || order.amount_paid < bill.paise) return "waiting";
  const payment = (await readPayments(bill.order_id)).find(({ status }) => status === "captured" || status === "refunded");
  if (!payment) return "waiting";
  await oneAtATime(LOCK, async (run) => {
    const [first] = await run<{ user_id: string | null; paise: number }>("update payments set status = 'paid', payment_id = $2, paid_at = now() where id = $1 and status = 'created' returning user_id, paise", [bill.id, payment.id]);
    if (first?.user_id) await write(run, first.user_id, { ref: `payment:${bill.id}`, kind: "recharge", amount: first.paise * PAISA, once: true });
  });
  return "paid";
}
export const settleOrder = async (order: string) => {
  const [bill] = await query<Bill>(`select ${BILL} from payments where order_id = $1`, [order]);
  return bill ? settle(bill) : null;
};

/** The owner gave money back in Razorpay, so the credit goes too. Razorpay is asked how much, so the same message twice changes nothing. */
export async function takeRefund(paymentId: string) {
  const payment = await readPayment(paymentId);
  await settleOrder(payment.order_id);
  await oneAtATime(LOCK, async (run) => {
    const [bill] = await run<{ id: string; user_id: string | null; refunded: number }>("select id, user_id, refunded from payments where payment_id = $1 for update", [payment.id]);
    const more = bill ? payment.amount_refunded - bill.refunded : 0;
    if (!(more > 0)) return;
    await run("update payments set refunded = $2 where id = $1", [bill.id, payment.amount_refunded]);
    if (bill.user_id) await write(run, bill.user_id, { ref: `refund:${bill.id}:${payment.amount_refunded}`, kind: "refund", amount: -more * PAISA, once: true });
  });
}

const settleOpen = (bills: Bill[]) => Promise.all(bills.map((bill) => settle(bill).catch((error) => console.error("Payment check failed:", error instanceof Error ? error.message : "unknown error"))));

const EVERY = process.env.NODE_ENV === "production" ? 10 * 60_000 : 1000;
let asked = 0;
/** Looks for payments and refunds that nobody told us about. While people use the app, at most every ten minutes. */
async function askRazorpay() {
  if (!canPay() || Date.now() - asked < EVERY) return;
  asked = Date.now();
  try {
    await settleOpen(await query<Bill>(`select ${BILL} from payments where status = 'created' and created_at between now() - interval '3 days' and now() - interval '2 minutes' order by created_at desc limit 20`));
    const refunded = [...new Set((await readRefunds()).map(({ payment_id }) => payment_id))];
    for (const { payment_id } of await query<{ payment_id: string }>("select payment_id from payments where payment_id = any($1) and refunded < paise", [refunded])) await takeRefund(payment_id);
  } catch (error) {
    console.error("Razorpay check failed:", error instanceof Error ? error.message : "unknown error");
  }
}

export async function paymentState(user: Owner, id: string) {
  const bill = await getBill(id);
  if (!bill || bill.user_id !== user.id) return null;
  try {
    return { state: await settle(bill), rupees: bill.paise / 100 };
  } catch (error) {
    console.error("Payment check failed:", error instanceof Error ? error.message : "unknown error");
    return { state: "waiting" as const, rupees: bill.paise / 100 };
  }
}

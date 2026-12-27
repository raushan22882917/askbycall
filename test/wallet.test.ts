import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { about, forFree, measured, used, type Meter } from "../src/lib/wallet/meter";
import { cleanRupees, costOf, costOfAll, featureOf, goesOn, priceOf, RUPEE, tokens, totals, type Used } from "../src/lib/wallet/prices";
import { signedMessage, signedPayment } from "../src/lib/wallet/razorpay";

test("each service costs what Sarvam's price list says", () => {
  assert.equal(costOf(["think", 1_000_000, 0, 0]), 10 * RUPEE);
  assert.equal(costOf(["talk", 1_000_000, 1_000_000, 1_000_000]), 25.25 * RUPEE);
  assert.equal(costOf(["ears", 60]), 0.49 * RUPEE);
  assert.equal(costOf(["dictate", 60]), 0.5 * RUPEE);
  assert.equal(costOf(["voice", 1000]), 2 * RUPEE);
  assert.equal(costOf(["paper", 3]), 1.5 * RUPEE);
});

test("a phone call is counted in started minutes and half minutes, as Sarvam does", () => {
  assert.equal(costOf(["agent", 45]), 3.5 * RUPEE);
  assert.equal(costOf(["agent", 61]), 7 * RUPEE);
  assert.equal(costOf(["phone", 61]), 0.6 * RUPEE);
  assert.equal(costOf(["agent", 0]), 0);
});

test("wrong numbers never give money back", () => {
  for (const bad of [-5, NaN, Infinity]) assert.equal(costOf(["think", bad, bad, bad]), 0);
  assert.equal(costOf(["think", 10, 500, 0]), costOf(["think", 10, 10, 0]));
  assert.equal(priceOf(3, 1.5), 5);
});

test("tokens come from Sarvam's own count, and are guessed when it is missing", () => {
  assert.deepEqual(tokens("think", { prompt_tokens: 100, completion_tokens: 20, prompt_tokens_details: { cached_tokens: 40 } }, ""), ["think", 100, 40, 20]);
  assert.deepEqual(tokens("judge", { input_tokens: 40, output_tokens: 0 }, ""), ["judge", 40, 0, 0]);
  assert.deepEqual(tokens("talk", undefined, "abcdef", "abc"), ["talk", 2, 0, 1]);
});

test("one piece of work is saved once, late parts by themselves, and two people are never mixed", async () => {
  const saved: [string | null, boolean, Used[]][] = [];
  const save = async (meter: Meter, all: Used[]) => void saved.push([meter.ref, meter.failed, [...all]]);
  let late = Promise.resolve();
  await Promise.all([
    measured(null, async () => { used("voice", 10); await new Promise((done) => setTimeout(done, 5)); about("call-1"); used("ears", 3); late = new Promise((done) => setTimeout(() => { used("think", 7, 0, 1); done(); }, 20)); }, save),
    measured("call-2", async () => { used("voice", 99); forFree(); }, save),
  ]);
  await late;
  assert.deepEqual(saved.sort((a, b) => String(a[0]).localeCompare(String(b[0]))), [["call-1", false, [["voice", 10], ["ears", 3]]], ["call-1", false, [["think", 7, 0, 1]]], ["call-2", true, [["voice", 99]]]]);
  used("voice", 5); // Nobody is counting.
  assert.equal(saved.length, 3);
});

test("work that breaks is free for the person, but still counted", async () => {
  let seen: Meter | null = null;
  await assert.rejects(measured(null, async () => { used("voice", 10); throw new Error("x"); }, async (meter) => { seen = meter; }));
  assert.equal(seen!.failed, true);
});

test("each request belongs to one feature, and a started call can always be finished", () => {
  assert.equal(featureOf("POST", ["sessions", "id", "turn"]), "talk");
  assert.equal(featureOf("GET", ["sessions", "id"]), null);
  assert.equal(featureOf("POST", ["voice-note"]), "teach");
  assert.equal(featureOf("POST", ["tasks", "id", "approve"]), null);
  assert.ok(goesOn(["sessions", "id", "turn"]) && goesOn(["sessions", "id", "finish"]) && goesOn(["callbacks", "id", "turn"]) && goesOn(["settings"]));
  assert.ok(!goesOn(["sessions"]) && !goesOn(["callbacks", "id", "start"]) && !goesOn(["sessions", "id", "minutes"]));
});

test("only whole rupees in the allowed range can be added", () => {
  assert.equal(cleanRupees(100), 100);
  for (const bad of [9, 5001, 10.5, -50, "100", NaN, null]) assert.equal(cleanRupees(bad), null);
});

test("only Razorpay's own signature counts", () => {
  const sign = (text: string, key: string) => createHmac("sha256", key).update(text).digest("hex");
  assert.ok(signedPayment("order_1", "pay_1", sign("order_1|pay_1", "k"), "k"));
  assert.ok(!signedPayment("order_2", "pay_1", sign("order_1|pay_1", "k"), "k"));
  assert.ok(!signedPayment("order_1", "pay_1", sign("order_1|pay_1", ""), ""));
  assert.ok(signedMessage("{}", sign("{}", "w"), "w"));
  assert.ok(!signedMessage("{ }", sign("{}", "w"), "w") && !signedMessage("{}", null, "w"));
});

test("the list adds up the parts of one call", () => {
  assert.deepEqual(totals([["ears", 2.4], ["ears", 2.4], ["talk", 100, 0, 5], ["talk", 50, 0, 5]]), [{ service: "talk", amount: 150, out: 10 }, { service: "ears", amount: 5, out: 0 }]);
  assert.equal(costOfAll([["voice", 1], ["voice", 2]]), 6000);
});

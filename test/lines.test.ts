import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { joining } from "../src/lib/agents/handling";
import { incoming } from "../src/lib/agents/incoming";
import { readCall, readLines } from "../src/lib/phone";
import { signedBySarvam } from "../src/lib/signature";

test("lines are read from the settings, and wrong ones are left out", () => {
  assert.deepEqual([...readLines(" a=+910000000001, b = +910000000002,c=123,=+910000000003")], [["a", "+910000000001"], ["b", "+910000000002"]]);
  assert.equal(readLines("").size, 0);
});

test("only a fresh message with Sarvam's signature counts", () => {
  const now = 1_800_000_000_000, at = "1800000000", body = '{"a":1}';
  const sign = (text: string) => `sha256=${createHmac("sha256", "whsec_x").update(text).digest("hex")}`;
  assert.ok(signedBySarvam("whsec_x", body, sign(`${at}.${body}`), at, now));
  assert.ok(!signedBySarvam("whsec_x", body + " ", sign(`${at}.${body}`), at, now), "changed body");
  assert.ok(!signedBySarvam("whsec_x", body, sign(`${at}.${body}`), at, now + 301_000), "too old");
  assert.ok(!signedBySarvam("", body, sign(`${at}.${body}`), at, now), "no secret set");
  assert.ok(!signedBySarvam("whsec_x", body, null, at, now));
});

test("a call report keeps the spoken words and refuses nonsense", () => {
  const sent = { interaction_id: "x/1", agent_phone_number: "+910000000001", user_phone_number: "hidden", duration: 60, end_datetime: "2026-12-25T10:01:00Z",
    interaction_transcript: [{ role: "agent", en_text: "Hello", indic_text: "नमस्ते, आप कौन हैं?" }, { role: "user", en_text: "I am Ramesh", indic_text: null }, { role: "tool", en_text: "x" }, null] };
  const call = readCall(sent)!;
  assert.deepEqual(call.lines.map(({ speaker, content, language }) => [speaker, content, language]), [["ai", "नमस्ते, आप कौन हैं?", "hi"], ["person", "I am Ramesh", "en"]]);
  assert.equal(call.from, null);
  assert.equal(call.started.toISOString(), "2026-12-25T10:00:00.000Z");
  for (const wrong of [null, "x", {}, { ...sent, interaction_id: "" }, { ...sent, agent_phone_number: "1" }]) assert.equal(readCall(wrong), null);
});

test("knowledge and instructions reach the assistant, and the safety rules come last", () => {
  const context = { name: "Asha", note: "", language: "hi" as const, reader: "en" as const, knowledge: "Blouse 450 rupees", wishes: "Ask for the bill number" };
  const text = incoming.instructions(context, "2026-12-25");
  assert.ok(text.indexOf("Blouse 450") > 0 && text.indexOf("bill number") < text.lastIndexOf("\nNever\n"));
  assert.match(incoming.known(context), /450/);
  assert.doesNotMatch(incoming.instructions({ ...context, knowledge: "", wishes: "" }, "2026-12-25"), /<knowledge>|<wishes>/);
});

test("when the person adds the AI to their own call, it only takes notes and says so", () => {
  const { manner, find_out, wishes } = joining("Asha");
  assert.match(wishes, /AI assistant/);
  assert.match(wishes, /does not want notes/);
  assert.match(`${manner} ${find_out}`, /Ask no questions/);
  assert.doesNotMatch(JSON.stringify(joining("Asha")), /[{}]{2}/);
});

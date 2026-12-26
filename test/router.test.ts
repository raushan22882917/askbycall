import assert from "node:assert/strict";
import { test } from "node:test";
import { NOBODY } from "../src/lib/agents/handling";
import { callerDigits, onlyOne, readSharedCall } from "../src/lib/router";

test("the same caller is recognised however the number is written", () => {
  for (const same of ["+919999900001", "09999900001", "919999900001", "99999 00001"]) assert.equal(callerDigits(same), "9999900001");
  for (const hidden of [null, "", "hidden", "121", "{{user_identifier}}", "sip:99999000011"]) assert.equal(callerDigits(hidden), null);
});

test("what Sarvam did not fill in counts as unknown", () => {
  assert.deepEqual(readSharedCall({ call: "{{interaction_id}}", caller: "{{caller}}", forwarded_from: "{{from}}" }), { id: null, caller: null, forwardedFrom: null });
  assert.deepEqual(readSharedCall(null), { id: null, caller: null, forwardedFrom: null });
});

test("one caller who rings two people at once belongs to nobody", () => {
  assert.equal(onlyOne([{ id: "a" }, { id: "b" }]), null);
  assert.equal(onlyOne([]), null);
  assert.deepEqual(onlyOne([{ id: "a" }, { id: "a" }]), { id: "a" });
});

test("when nobody is found, the AI names no one and takes no message", () => {
  assert.match(NOBODY.wishes, /Do not take a message/);
  assert.doesNotMatch(JSON.stringify(NOBODY), /[{}]{2}/);
});

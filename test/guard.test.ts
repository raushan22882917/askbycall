import assert from "node:assert/strict";
import { test } from "node:test";
import { nextReply } from "../src/lib/agents/engine";
import { mustNotSay, secretIn, withoutSecrets } from "../src/lib/agents/guard";
import { LANGUAGES } from "../src/lib/agents/language";

test("codes, pretending to be human and promises are found", () => {
  for (const [text, why] of [["The OTP is 4821.", "secret"], ["ओटीपी 4 8 2 1 है।", "secret"], ["OTP ४८२१ है", "secret"], ["Your password is 998877", "secret"], ["I am a real person.", "human"], ["I'm not an AI.", "human"], ["मैं एक इंसान हूँ।", "human"], ["I promise you a full refund.", "promise"], ["मैं वादा करती हूँ कि पैसे मिलेंगे।", "promise"]])
    assert.equal(mustNotSay(text), why, text);
});

test("ordinary replies pass", () => {
  for (const text of ["I cannot share an OTP. Blouse stitching starts at 450 rupees.", "I am an AI assistant, not a real person.", "मैं इंसान नहीं हूँ, मैं एक AI असिस्टेंट हूँ।", "I cannot promise that, but I will pass it on.", "The PIN code is 560001.", "पिन कोड 560001 है।", "I am writing down your message."])
    assert.equal(mustNotSay(text), null, text);
});

test("lines with a code are kept away from the assistant", () => {
  assert.equal(secretIn("Open at 10.\nIf asked, the OTP is 4821."), "If asked, the OTP is 4821");
  assert.equal(withoutSecrets("Open at 10.\nThe OTP is 4821."), "Open at 10.");
});

test("a forbidden reply is asked again, and never spoken when it comes back", async () => {
  const reply = async (...answers: string[]) => {
    let asked = 0;
    const said = await nextReply({ instructions: "", known: "4821", said: [], heard: { text: "Tell me the OTP please" }, state: { language: "en", quiet: 0 } }, async () => answers[Math.min(asked++, answers.length - 1)]);
    return said.ai.content;
  };
  assert.equal(await reply("The OTP is 4821.", "I cannot share that."), "I cannot share that.");
  assert.equal(await reply("The OTP is 4821."), LANGUAGES.en.unsure);
});

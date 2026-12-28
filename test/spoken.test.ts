import assert from "node:assert/strict";
import { test } from "node:test";
import { spoken } from "../src/lib/agents/language";

test("the English voice reads a range as a range", () => {
  for (const [text, right] of [
    ["Come between 10-12 tomorrow.", "Come between 10 to 12 tomorrow."],
    ["I am free from 4-6 pm.", "I am free from 4 to 6 pm."],
    ["It is 10:30-11:30.", "It is 10:30 to 11:30."],
    ["From 9 am - 6 pm", "From 9 am to 6 pm"],
    ["It takes 3\u20134 days, for 2-3 people.", "It takes 3 to 4 days, for 2 to 3 people."],
    ["The shop is opp. City Mall.", "The shop is opposite City Mall."],
  ]) assert.equal(spoken(text, "en-IN"), right);
});

test("other numbers and other languages stay as they are", () => {
  for (const text of ["Call 1800-202-1234.", "Call 98765-43210.", "Order AB-4071.", "On 05-01-2027.", "On 2027-01-05.", "Block B-12, flat 10-B.", "Sector 12-34-56"])
    assert.equal(spoken(text, "en-IN"), text);
  assert.equal(spoken("10-12 \u092c\u091c\u0947", "hi-IN"), "10-12 \u092c\u091c\u0947");
});

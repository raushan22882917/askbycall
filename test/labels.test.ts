import assert from "node:assert/strict";
import { test } from "node:test";
import { noLabel, orNull } from "../src/lib/agents/check";

test("our own label never reaches a report", () => {
  assert.equal(noLabel("OTHER spoke in Tamil. OTHER said yes to OTHER."), "The other person spoke in Tamil. The other person said yes to the other person.");
  assert.equal(orNull("OTHER ने हाँ कहा"), "सामने वाले ने हाँ कहा");
  assert.equal(noLabel("Another person, or other people"), "Another person, or other people");
  assert.equal(noLabel("अन्य ने बताया कि फोन कल तैयार होगा। अन्य को याद है।"), "सामने वाले ने बताया कि फोन कल तैयार होगा। सामने वाले को याद है।");
  assert.equal(noLabel("दो अन्य ने हाँ कहा। अन्य दुकानें बंद हैं।"), "दो अन्य ने हाँ कहा। अन्य दुकानें बंद हैं।");
  assert.equal(orNull("null"), null);
});

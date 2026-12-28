import assert from "node:assert/strict";
import { test } from "node:test";
import { MOST_KNOWLEDGE, MOST_WISHES, room } from "../src/lib/room.ts";

test("an empty box says how much fits", () => {
  assert.equal(room("", MOST_KNOWLEDGE), "Up to 6,000 letters");
  assert.equal(room("", MOST_WISHES), "Up to 1,500 letters");
});

test("a box with text says how much is left", () => {
  assert.equal(room("Shop", MOST_WISHES), "1,496 letters left");
  assert.equal(room("a".repeat(1499), MOST_WISHES), "1 letter left");
  assert.equal(room("a".repeat(1500), MOST_WISHES), "0 letters left");
});

test("a text that does not fit says by how much", () => {
  assert.equal(room("a".repeat(1501), MOST_WISHES), "1 letter too long");
  assert.equal(room("a".repeat(7234), MOST_KNOWLEDGE), "1,234 letters too long");
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { loudness, makeEars, THINKING } from "../src/lib/ears.ts";

const piece = (level: number) => {
  const samples = Int16Array.from({ length: 640 }, (_, i) => Math.round(Math.sin(i / 3) * level * 32767 * Math.SQRT2));
  return String.fromCharCode(...new Uint8Array(samples.buffer));
};
const quiet = piece(0.002);
const voice = piece(0.1);
const run = (ears: ReturnType<typeof makeEars>, sound: string, times: number, overAi = false) => Array.from({ length: times }, () => ears.hear(sound, overAi));

test("measures loudness, also of negative samples", () => {
  assert.equal(loudness(piece(0)), 0);
  assert.ok(Math.abs(loudness(voice) - 0.1) < 0.005);
});

test("one sentence with a short pause stays one sentence, and keeps its first sound", () => {
  const ears = makeEars();
  run(ears, quiet, 50);
  assert.equal(run(ears, voice, 3).at(-1)!.type, "started");
  run(ears, voice, 20);
  assert.ok(run(ears, quiet, 12).every((event) => event.type === "talking"));
  run(ears, voice, 20);
  const last = run(ears, quiet, 21).at(-1)!;
  assert.equal(last.type, "said");
  assert.equal(last.type === "said" && last.sound.length, 1280 * (8 + 43 + 12 + 21));
});

test("a click is not speech, and a long talk is cut before 30 seconds", () => {
  const ears = makeEars();
  run(ears, voice, 3);
  assert.ok(run(ears, quiet, 30).every((event) => event.type !== "said"));
  const events = run(ears, voice, 740);
  const said = events.find((event) => event.type === "said");
  assert.ok(said?.type === "said" && said.sound.length / 32_000 <= 28.1);
});

test("a soft echo does not stop the AI, but a person does", () => {
  const ears = makeEars();
  assert.ok(run(ears, piece(0.03), 40, true).every((event) => event.type === "quiet"));
  assert.equal(run(ears, voice, 7, true).at(-1)!.type, "started");
});

test("Stop keeps what was said, but not a click, and a request may have longer pauses", () => {
  const ears = makeEars(THINKING);
  run(ears, quiet, 20);
  run(ears, voice, 20);
  assert.ok(run(ears, quiet, 39).every((event) => event.type === "talking"));
  run(ears, voice, 10);
  assert.equal(ears.finish().length, 1280 * (8 + 20 + 39 + 10));
  assert.equal(ears.finish(), "");
  run(ears, voice, 3);
  assert.equal(ears.finish(), "");
});

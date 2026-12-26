import assert from "node:assert/strict";
import { test } from "node:test";
import { busyEnd, readCalls, takenByAi } from "../src/lib/simcalls.ts";

const at = Date.parse("2026-12-25T10:00:00Z");
const row = (seconds: number, phone: string | null, kind = "incoming") => ({ id: "1", kind, started_at: new Date(at + seconds * 1000).toISOString(), phone });

test("a forwarded call is matched by number and time", () => {
  const call = { number: "+91 90000 00001", at };
  assert.ok(takenByAi(call, [row(25, "09000000001")]));
  assert.equal(takenByAi(call, [row(25, "9000000002"), row(600, "9000000001"), row(-60, "9000000001"), row(25, null), row(25, "9000000001", "outgoing")]), undefined);
  assert.equal(takenByAi({ number: null, at }, [row(25, null)]), undefined);
});

test("a broken list is empty", () => {
  assert.deepEqual(readCalls("oops"), []);
  assert.deepEqual(readCalls('[{"number":null,"at":5},{"x":1},null]'), [{ number: null, at: 5 }]);
});

test("busy ends at its time, never by mistake", () => {
  assert.equal(busyEnd(null), 0);
  assert.equal(busyEnd(undefined), 0);
  assert.equal(busyEnd({ until: null }), -1);
  assert.equal(busyEnd({ until: "2026-12-25T10:00:00Z" }), Date.parse("2026-12-25T10:00:00Z"));
  assert.equal(busyEnd({ until: "nonsense" }), 0);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { cell, change, filterQuery, readFilters, readRange, ticks, toBars } from "../src/lib/figures";

test("strange ranges and filters fall back to safe ones", () => {
  assert.equal(readRange("7"), 7);
  for (const bad of ["1", "", undefined, ["7"], "7; drop"]) assert.equal(readRange(bad), 30);
  assert.deepEqual(readFilters({ kind: "constructor", days: "5", page: "-2", needs: "yes", q: ["a"] }), { q: "", kind: "", needs: false, days: 0, page: 1 });
  const filters = readFilters({ q: "  parcel   kal ", kind: "phone", days: "7", page: "3", needs: "1" });
  assert.deepEqual(filters, { q: "parcel kal", kind: "phone", needs: true, days: 7, page: 3 });
  assert.equal(filterQuery(filters), "?q=parcel+kal&kind=phone&needs=1&days=7");
  assert.equal(filterQuery(filters, { page: 4, q: "" }), "?kind=phone&needs=1&days=7&page=4");
});

test("twelve weeks become twelve bars and no call is lost", () => {
  const days = Array.from({ length: 84 }, (_, i) => ({ day: `d${i}`, phone: 1, app: i % 2 }));
  const bars = toBars(days, 84);
  assert.equal(bars.length, 12);
  assert.deepEqual(bars[0], { from: "d0", to: "d6", phone: 7, app: 3 });
  assert.equal(bars.reduce((sum, bar) => sum + bar.phone + bar.app, 0), 126);
  assert.equal(toBars(days.slice(0, 7), 7).length, 7);
});

test("the scale is whole and always reaches the highest bar", () => {
  assert.deepEqual(ticks(0), [0, 1]);
  assert.deepEqual(ticks(3), [0, 1, 2, 3]);
  for (const most of [1, 4, 5, 9, 33, 250, 1999, 9001]) {
    const scale = ticks(most);
    assert.ok(scale.at(-1)! >= most && scale.length <= 5 && scale.every(Number.isInteger), String(most));
  }
});

test("a change says what it is compared with", () => {
  assert.equal(change(5, 3, 30), "2 more than the 30 days before");
  assert.equal(change(1, 3, 84), "2 fewer than the 12 weeks before");
  assert.equal(change(0, 0, 7), "Also none in the 7 days before");
});

test("a caller cannot put a formula into the exported file", () => {
  assert.equal(cell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
  assert.equal(cell(" +91 98"), `"' +91 98"`);
  assert.equal(cell("कल शाम\n6 बजे"), '"कल शाम 6 बजे"');
  assert.equal(cell(null), '""');
});

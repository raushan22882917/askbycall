import assert from "node:assert/strict";
import { test } from "node:test";
import { tenDigits } from "../src/lib/digits.ts";

test("an Indian mobile number is read however the SIM or the person writes it", () => {
  for (const written of ["9000000001", "+91 90000 00001", "919000000001", "09000000001", "0091-90000-00001"]) assert.equal(tenDigits(written), "9000000001");
});
test("anything else is not a mobile number", () => {
  for (const written of ["", null, undefined, "12345", "5000000001", "+15551234567", "90000000012"]) assert.equal(tenDigits(written), null);
});

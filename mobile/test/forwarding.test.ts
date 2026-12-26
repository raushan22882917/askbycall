import assert from "node:assert/strict";
import { test } from "node:test";
import { dialLink, forwardingCodes } from "../src/lib/forwarding.ts";

test("the code holds the whole number, and strange numbers give no code", () => {
  for (const number of ["+91 79000 00001", "917900000001", "07900000001", "7900000001"]) assert.equal(forwardingCodes(number)?.on, "**004*+917900000001#");
  assert.equal(forwardingCodes("+91 79000 00001")?.off, "##004#");
  for (const number of ["", "+1 202 555 0100 00", "+91 7900", "12345"]) assert.equal(forwardingCodes(number), null);
});

test("the # and + signs reach the phone app", () => {
  const link = dialLink("**004*+917900000001#");
  assert.ok(!link.includes("#") && !link.includes("+"));
  assert.equal(decodeURIComponent(link), "tel:**004*+917900000001#");
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { cleanPhone, readPhoneProof } from "../src/lib/phone-login";

test("Indian mobile numbers are read in the ways people type them, and others are refused", () => {
  for (const typed of ["9999900000", "99999 00000", "+91 99999-00000", "919999900000", "09999900000", "0091 9999900000"]) assert.equal(cleanPhone(typed), "+919999900000", typed);
  assert.equal(cleanPhone("9199990000"), "+919199990000"); // Starts with 91, but is a whole number by itself.
  for (const junk of ["", "12345", "5999900000", "+1 650 555 0100", "99999000001", "99999abcde", null, 5]) assert.equal(cleanPhone(junk), null, String(junk));
});

test("only a fresh proof of a phone number, signed by Firebase for our project, is accepted", async () => {
  const [firebase, other] = await Promise.all([generateKeyPair("RS256"), generateKeyPair("RS256")]);
  const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(firebase.publicKey)), kid: "k", alg: "RS256" }] });
  const now = Math.floor(Date.now() / 1000);
  const good = { sub: "u", aud: "ours", iss: "https://securetoken.google.com/ours", auth_time: now - 30, phone_number: "+919999900000", firebase: { sign_in_provider: "phone" } };
  const proof = (claims: object = {}, expires = "1h", key = firebase.privateKey) =>
    new SignJWT({ ...good, ...claims }).setProtectedHeader({ alg: "RS256", kid: "k" }).setIssuedAt().setExpirationTime(expires).sign(key);
  const read = async (made: Promise<string>, ours = "ours") => readPhoneProof(await made, ours, keys);

  assert.equal(await read(proof()), "+919999900000");
  const refused = [
    proof({ aud: "another" }), proof({ iss: "https://securetoken.google.com/another" }), proof({ auth_time: now - 11 * 60 }), proof({ auth_time: undefined }), proof({ auth_time: now + 3600 }),
    proof({ phone_number: undefined }), proof({ phone_number: "+16505550100" }), proof({ firebase: { sign_in_provider: "password" } }), proof({ firebase: undefined }), proof({}, "-1m"), proof({}, "1h", other.privateKey),
  ];
  for (const made of refused) assert.equal(await read(made), null);
  assert.equal(await read(proof(), ""), null);
  for (const junk of ["", "a.b.c", null, 5]) assert.equal(await readPhoneProof(junk, "ours", keys), null);
});

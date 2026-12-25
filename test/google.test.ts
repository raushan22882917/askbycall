import assert from "node:assert/strict";
import { test } from "node:test";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { readGoogleProof } from "../src/lib/google";

test("only a fresh proof signed by Google, for this app, with a checked email, is accepted", async () => {
  const [google, other] = await Promise.all([generateKeyPair("RS256"), generateKeyPair("RS256")]);
  const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(google.publicKey)), kid: "k", alg: "RS256" }] });
  const good = { sub: "1", aud: "ours", iss: "https://accounts.google.com", email: "Riya@Example.com", email_verified: true, given_name: "Riya" };
  const proof = (claims: object = {}, expires = "1h", key = google.privateKey) =>
    new SignJWT({ ...good, ...claims }).setProtectedHeader({ alg: "RS256", kid: "k" }).setIssuedAt().setExpirationTime(expires).sign(key);
  const read = async (made: Promise<string>, apps = ["ours", "ours-ios"]) => readGoogleProof(await made, apps, keys);

  assert.deepEqual(await read(proof()), { googleId: "1", email: "riya@example.com", name: "Riya" });
  assert.equal((await read(proof({ given_name: undefined })))?.name, "riya");
  const refused = [proof({ aud: "another-app" }), proof({ iss: "https://evil.example" }), proof({ email_verified: false }), proof({ email: undefined }), proof({}, "-1m"), proof({}, "1h", other.privateKey)];
  for (const made of refused) assert.equal(await read(made), null);
  assert.equal(await read(proof(), []), null);
  for (const junk of ["", "a.b.c", null, 5]) assert.equal(await readGoogleProof(junk, ["ours"], keys), null);
});

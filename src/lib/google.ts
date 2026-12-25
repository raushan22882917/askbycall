import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { cleanEmail, cleanName } from "./validate";

export type GooglePerson = { googleId: string; email: string; name: string };

// Google's public keys. They are fetched when first needed and then kept.
const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const clientIds = () => (process.env.GOOGLE_CLIENT_IDS ?? "").split(",").map((id) => id.trim()).filter(Boolean);

/** The public ID the website gives to the Google button. It is the first one, and empty when Google login is not set up. */
export const webClientId = () => clientIds()[0] ?? "";

/** Reads the proof the Google button gives the website or the app. Returns null unless Google signed it, for this app, and it is still fresh. */
export async function readGoogleProof(proof: unknown, apps = clientIds(), keys: JWTVerifyGetKey = googleKeys): Promise<GooglePerson | null> {
  if (typeof proof !== "string" || !proof || !apps.length) return null;
  try {
    const { payload } = await jwtVerify(proof, keys, {
      algorithms: ["RS256"], audience: apps, issuer: ["https://accounts.google.com", "accounts.google.com"], requiredClaims: ["sub", "exp"],
    });
    const email = cleanEmail(payload.email);
    if (!payload.sub || !email || payload.email_verified !== true) return null;
    return { googleId: payload.sub, email, name: cleanName(payload.given_name) ?? cleanName(payload.name) ?? email.split("@")[0].slice(0, 40) };
  } catch (error) {
    // The reason only, never the proof itself.
    console.error("Google login refused:", error instanceof Error ? error.message : "unknown");
    return null;
  }
}

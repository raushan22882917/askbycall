import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

// Google Firebase sends the code by SMS and checks it. We only check the signed proof it gives afterwards.

const firebaseKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
const project = () => (process.env.FIREBASE_PROJECT_ID ?? "").trim();
/** Minutes a checked number stays good. Long enough to type a first name after the code. */
const FRESH = 10;

export type PhoneSetup = { projectId: string; apiKey: string };

/** What the website needs to ask for a code. Both values are public. Null while phone login is not set up. */
export function phoneSetup(): PhoneSetup | null {
  const apiKey = (process.env.FIREBASE_WEB_API_KEY ?? "").trim();
  return project() && apiKey ? { projectId: project(), apiKey } : null;
}

/** An Indian mobile number as +91 and ten digits, or null. */
export function cleanPhone(value: unknown) {
  if (typeof value !== "string") return null;
  const digits = value.replace(/[\s().-]/g, "").replace(/^(\+91|0091|91(?=\d{10}$)|0(?=\d{10}$))/, "");
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null;
}

/** Reads the proof that someone typed the right code. Returns their number, or null unless Firebase signed it, for our project, just now. */
export async function readPhoneProof(proof: unknown, ours = project(), keys: JWTVerifyGetKey = firebaseKeys): Promise<string | null> {
  if (typeof proof !== "string" || !proof || !ours) return null;
  try {
    const { payload } = await jwtVerify(proof, keys, {
      algorithms: ["RS256"], audience: ours, issuer: `https://securetoken.google.com/${ours}`, requiredClaims: ["sub", "exp", "auth_time"],
    });
    const { sign_in_provider: way } = (payload.firebase ?? {}) as { sign_in_provider?: unknown };
    const age = Date.now() / 1000 - Number(payload.auth_time);
    if (way !== "phone" || !(age > -60 && age < FRESH * 60)) return null;
    return cleanPhone(payload.phone_number);
  } catch (error) {
    // The reason only, never the proof or the number.
    console.error("Phone login refused:", error instanceof Error ? error.message : "unknown");
    return null;
  }
}

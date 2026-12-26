"use client";

import type { ConfirmationResult, RecaptchaVerifier } from "firebase/auth";
import { useEffect, useRef, useState } from "react";
import type { PhoneSetup } from "@/lib/phone-login";
import { Field } from "./Field";

const AGAIN = 30; // seconds before a new code can be asked for

/** Firebase's own error names, in words a person can act on. */
function explain(error: unknown) {
  const code = String((error as { code?: unknown })?.code ?? "");
  if (/invalid-phone-number|missing-phone-number/.test(code)) return "This mobile number is not right. Please check it.";
  if (/invalid-verification-code|missing-verification-code/.test(code)) return "This code is not right. Please check the SMS.";
  if (/code-expired|session-expired/.test(code)) return "This code is too old. Ask for a new one.";
  if (/too-many-requests|quota-exceeded/.test(code)) return "Too many codes were asked for. Please try again later.";
  if (/network-request-failed/.test(code)) return "No internet. Please check your connection and try again.";
  if (/user-disabled/.test(code)) return "This number cannot be used.";
  console.error("Phone login:", code || error);
  return "The code could not be sent. Please try again later.";
}

async function firebaseAuth(setup: PhoneSetup) {
  const [{ getApps, initializeApp }, auth] = await Promise.all([import("firebase/app"), import("firebase/auth")]);
  const [known] = getApps();
  if (known) return { auth, ours: auth.getAuth(known) };
  // Kept in memory only: our own cookie keeps people logged in, not Firebase.
  const app = initializeApp({ apiKey: setup.apiKey, projectId: setup.projectId, authDomain: `${setup.projectId}.firebaseapp.com` });
  return { auth, ours: auth.initializeAuth(app, { persistence: auth.inMemoryPersistence }) };
}

/** Asks for a mobile number, sends a code by SMS, and hands back a signed proof. Our server checks the proof. */
export function PhoneProof({ setup, onProof, busy, action = "Continue" }: { setup: PhoneSetup; onProof: (proof: string) => void; busy?: boolean; action?: string }) {
  const robotCheck = useRef<HTMLDivElement>(null);
  const verifier = useRef<RecaptchaVerifier | null>(null);
  const [number, setNumber] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<ConfirmationResult | null>(null);
  const [wait, setWait] = useState(0);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const off = working || busy;

  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  useEffect(() => () => verifier.current?.clear(), []);

  async function send() {
    const digits = number.replace(/\D/g, "").replace(/^(0|91)(?=\d{10}$)/, "");
    if (!/^[6-9]\d{9}$/.test(digits)) return setError("Enter a 10 digit Indian mobile number.");
    setWorking(true);
    setError("");
    try {
      const { auth, ours } = await firebaseAuth(setup);
      // A used check cannot be used again, so each code gets a new one in a new box.
      verifier.current?.clear();
      const box = document.createElement("div");
      robotCheck.current?.replaceChildren(box);
      verifier.current = new auth.RecaptchaVerifier(ours, box, { size: "invisible" });
      setSent(await auth.signInWithPhoneNumber(ours, `+91${digits}`, verifier.current));
      setNumber(digits);
      setCode("");
      setWait(AGAIN);
    } catch (problem) {
      setError(explain(problem));
    }
    setWorking(false);
  }

  async function check() {
    if (!/^\d{6}$/.test(code)) return setError("Enter the 6 digits from the SMS.");
    setWorking(true);
    setError("");
    try {
      const { user } = await sent!.confirm(code);
      onProof(await user.getIdToken());
    } catch (problem) {
      setError(explain(problem));
    }
    setWorking(false);
  }

  return (
    <form className="stack" noValidate onSubmit={(event) => { event.preventDefault(); if (!off) void (sent ? check() : send()); }}>
      {!sent ? (
        <Field label="Mobile number" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" maxLength={16} required placeholder="10 digits"
          hint="We send a code by SMS. Only Indian numbers (+91) work now." error={error} value={number} onChange={(event) => setNumber(event.target.value)} />
      ) : (
        <Field label={`Code sent to +91 ${number}`} name="code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus
          hint="Never share this code with anyone." error={error} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} />
      )}
      <button className="button" disabled={off}>{off ? "One moment" : sent ? action : "Send code"}</button>
      {sent && (
        <div className="code-help">
          <button type="button" className="textbutton" disabled={off || wait > 0} onClick={() => void send()}>{wait ? `New code in ${wait} s` : "Send a new code"}</button>
          <button type="button" className="textbutton" disabled={off} onClick={() => { setSent(null); setError(""); setWait(0); }}>Change number</button>
        </div>
      )}
      <div ref={robotCheck} />
    </form>
  );
}

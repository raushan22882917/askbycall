"use client";

import { startTransition, useActionState, useState } from "react";
import { addGoogle, addPhone, deleteAccount, saveSettings, type FormState } from "@/app/actions";
import { Field } from "./Field";
import { GoogleButton } from "./GoogleButton";
import { PhoneProof } from "./PhoneProof";
import type { PhoneSetup } from "@/lib/phone-login";

export function ProfileForm({ name, language, voice }: { name: string; language: "hi" | "en"; voice: "female" | "male" }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveSettings, {});
  return (
    <form action={action} className="stack" noValidate>
      <Field label="First name" name="name" defaultValue={name} key={name} maxLength={40} autoComplete="given-name" error={state.errors?.name} />
      <div className="field">
        <label htmlFor="language">Your language</label>
        <select id="language" name="language" defaultValue={language} key={language}>
          <option value="hi">हिन्दी (Hindi)</option>
          <option value="en">English</option>
        </select>
        <p className="hint">Answers from your calls will come back in this language.</p>
      </div>
      <div className="field">
        <label htmlFor="voice">Voice of your AI</label>
        <select id="voice" name="voice" defaultValue={voice} key={voice}>
          <option value="female">Female</option>
          <option value="male">Male</option>
        </select>
        <p className="hint">For calls in the app. A connected phone number keeps its own voice.</p>
      </div>
      <button className="button" disabled={pending}>{pending ? "Saving" : "Save"}</button>
      <p role="status">{state.ok && !pending ? state.message : ""}</p>
    </form>
  );
}

/** How the person can log in, and ways to add a mobile number or Google. */
export function Logins({ email, google, password, phone, setup, clientId }: { email: string | null; google: boolean; password: boolean; phone: string | null; setup: PhoneSetup | null; clientId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addGoogle, {});
  const [phoneState, connect, connecting] = useActionState<FormState, FormData>(addPhone, {});
  const ways = [phone && `Your mobile number ${phone}`, google && "Google", password && "Your email and password"].filter(Boolean).join(", or ");
  const [typed, setTyped] = useState("");
  const [missing, setMissing] = useState(false);
  const wrong = missing && !typed ? "Type your password first, then press the Google button." : state.errors?.password;
  function withGoogle(proof: string) {
    if (!typed) return setMissing(true);
    const form = new FormData();
    form.set("proof", proof);
    form.set("password", typed);
    startTransition(() => {
      action(form);
      setTyped("");
      setMissing(false);
    });
  }

  function withPhone(proof: string) {
    const form = new FormData();
    form.set("proof", proof);
    startTransition(() => connect(form));
  }

  return (
    <section className="logins" aria-labelledby="logins">
      <h2 id="logins">How you log in</h2>
      <p className="state good">{ways}</p>
      <p className="hint">This works on the website and in the app.</p>
      <p role="status">{state.ok ? "Google is connected." : ""}</p>
      <p role="status">{phoneState.ok ? "Your mobile number is added." : ""}</p>
      {!phone && setup && (
        <div className="stack">
          <h3>Add your mobile number</h3>
          <p>Then you can log in with a code by SMS. Your calls stay in this account.</p>
          {phoneState.message && !connecting && <p className="notice" role="alert">{phoneState.message}</p>}
          <PhoneProof setup={setup} onProof={withPhone} busy={connecting} action="Add number" />
        </div>
      )}
      {!google && password && clientId && (
        <div className="stack">
          <h3>Connect Google</h3>
          <p>Type your password, then choose the Google account {email}. Your password keeps working.</p>
          {state.message && !pending && <p className="notice" role="alert">{state.message}</p>}
          <Field label="Your password" name="google-password" type="password" autoComplete="current-password" maxLength={200} value={typed} onChange={(event) => setTyped(event.target.value)} error={pending ? undefined : wrong} />
          <GoogleButton clientId={clientId} onProof={withGoogle} />
          {pending && <p role="status">Connecting</p>}
        </div>
      )}
    </section>
  );
}

/** `google` is set for people who only log in with Google. They have no password, so Google confirms it is them. */
export function DeleteAccount({ google, phone }: { google?: string; phone?: PhoneSetup | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(deleteAccount, {});
  function confirm(name: string, proof: string) {
    const form = new FormData();
    form.set(name, proof);
    startTransition(() => action(form));
  }

  if (phone) {
    // Not inside the form below: the number and the code have a form of their own.
    return (
      <details>
        <summary>Delete my account</summary>
        <div className="stack">
          <p>This deletes your account and every call on your list. It cannot be undone.</p>
          <p>To confirm, type the mobile number you log in with, then the code. Your account is deleted right after that.</p>
          {state.message && !pending && <p className="notice" role="alert">{state.message}</p>}
          <PhoneProof setup={phone} onProof={(proof) => confirm("phone-proof", proof)} busy={pending} action="Delete account and calls" />
        </div>
      </details>
    );
  }

  return (
    <details>
      <summary>Delete my account</summary>
      <form action={action} className="stack" noValidate>
        <p>This deletes your account and every call on your list. It cannot be undone.</p>
        {state.message && <p className="notice" role="alert">{state.message}</p>}
        {google ? (
          <>
            <p>To confirm, choose the Google account you log in with. Your account is deleted right after that.</p>
            <GoogleButton clientId={google} onProof={(proof) => confirm("proof", proof)} />
            <p role="status">{pending ? "Deleting" : ""}</p>
          </>
        ) : (
          <>
            <Field label="Your password, to confirm" name="password" type="password" autoComplete="current-password" error={state.errors?.password} />
            <button className="button danger" disabled={pending}>{pending ? "Deleting" : "Delete account and calls"}</button>
          </>
        )}
      </form>
    </details>
  );
}

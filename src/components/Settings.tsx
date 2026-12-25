"use client";

import { startTransition, useActionState } from "react";
import { deleteAccount, saveSettings, type FormState } from "@/app/actions";
import { Field } from "./Field";
import { GoogleButton } from "./GoogleButton";

export function ProfileForm({ name, language }: { name: string; language: "hi" | "en" }) {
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
      <button className="button" disabled={pending}>{pending ? "Saving" : "Save"}</button>
      <p role="status">{state.ok && !pending ? state.message : ""}</p>
    </form>
  );
}

/** `google` is set for people who log in with Google. They have no password, so Google confirms it is them. */
export function DeleteAccount({ google }: { google?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(deleteAccount, {});
  function withGoogle(proof: string) {
    const form = new FormData();
    form.set("proof", proof);
    startTransition(() => action(form));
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
            <GoogleButton clientId={google} onProof={withGoogle} />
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

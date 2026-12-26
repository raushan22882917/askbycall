"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useState } from "react";
import { continueWithGoogle, continueWithPhone, logIn, signUp, type FormState } from "@/app/actions";
import { CARRIED_TASK } from "./carried";
import { Field } from "./Field";
import { GoogleButton } from "./GoogleButton";
import { PhoneProof } from "./PhoneProof";
import type { PhoneSetup } from "@/lib/phone-login";

export function AuthForm({ mode, google, phone }: { mode: "login" | "signup"; google: string; phone: PhoneSetup | null }) {
  const isSignup = mode === "signup";
  const [state, action, pending] = useActionState<FormState, FormData>(isSignup ? signUp : logIn, {});
  const [googleState, enterGoogle, googlePending] = useActionState<FormState, FormData>(continueWithGoogle, {});
  const [phoneState, enterPhone, phonePending] = useActionState<FormState, FormData>(continueWithPhone, {});
  const [phoneProof, setPhoneProof] = useState("");
  const [task, setTask] = useState("");
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      setTask(sessionStorage.getItem(CARRIED_TASK) ?? "");
    } catch {}
  }, []);

  function withGoogle(proof: string) {
    const form = new FormData();
    form.set("proof", proof);
    if (task) form.set("task", task);
    startTransition(() => enterGoogle(form));
  }

  function withPhone(proof: string) {
    setPhoneProof(proof);
    const form = new FormData();
    form.set("proof", proof);
    if (task) form.set("task", task);
    startTransition(() => enterPhone(form));
  }

  return (
    <main className="wrap auth">
      <div className="auth-form">
        <h1>{isSignup ? "Create your account" : "Log in"}</h1>
        {phone && (
          <div className="ways">
            {phoneState.message && !phonePending && <p className="notice" role="alert">{phoneState.message}</p>}
            {phoneState.fresh ? (
              <form action={enterPhone} className="stack" noValidate>
                <input type="hidden" name="proof" value={phoneProof} />
                {task && <input type="hidden" name="task" value={task} />}
                <Field label="First name" name="name" autoComplete="given-name" maxLength={40} required autoFocus hint="The AI will say it is calling for this name" error={phoneState.errors?.name} />
                <button className="button" disabled={phonePending}>{phonePending ? "One moment" : "Create account"}</button>
              </form>
            ) : <PhoneProof setup={phone} onProof={withPhone} busy={phonePending} />}
            <p className="or">Or use another way</p>
          </div>
        )}
        {google && (
          <div className="ways">
            {googleState.message && !googlePending && <p className="notice" role="alert">{googleState.message}</p>}
            <GoogleButton clientId={google} onProof={withGoogle} />
            <p role="status" className={googlePending ? undefined : "sr"}>{googlePending ? "Logging you in" : ""}</p>
            <p className="or">Or use your email</p>
          </div>
        )}
        <form action={action} className="stack" noValidate>
          {task && <input type="hidden" name="task" value={task} />}
          {state.message && <p className="notice" role="alert">{state.message}</p>}
          {isSignup && (
            <Field label="First name" name="name" autoComplete="given-name" maxLength={40} required
              hint="The AI will say it is calling for this name" error={state.errors?.name} defaultValue={state.values?.name} />
          )}
          <Field label="Email" name="email" type="email" inputMode="email" autoComplete="email" required
            error={state.errors?.email} defaultValue={state.values?.email} />
          <div className="password">
            <Field label="Password" name="password" type={show ? "text" : "password"} required maxLength={200}
              autoComplete={isSignup ? "new-password" : "current-password"} hint={isSignup ? "At least 10 characters" : undefined}
              error={state.errors?.password} />
            <button type="button" className="textbutton" aria-pressed={show} onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}<span className="sr"> password</span></button>
          </div>
          <button className="button" disabled={pending || googlePending}>{pending ? "One moment" : isSignup ? "Create account" : "Log in"}</button>
        </form>
        <p className="agree">By continuing, you agree to our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>
        <p className="switch">
          {isSignup ? <>Already have an account? <Link href="/login">Log in</Link></> : <>New here? <Link href="/signup">Create an account</Link></>}
        </p>
      </div>
      <aside className="note" data-carried={task ? "" : undefined}>
        <div className="note-paper">
          <p className="meta">{task ? "Waiting for you after this" : "For example"}</p>
          <p className="note-text" dir="auto">{task || "Clinic mein kal shaam ka appointment, 5 baje ke baad"}</p>
        </div>
      </aside>
    </main>
  );
}

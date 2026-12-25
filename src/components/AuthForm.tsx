"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { logIn, signUp, type FormState } from "@/app/actions";
import { CARRIED_TASK } from "./carried";
import { Field } from "./Field";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const isSignup = mode === "signup";
  const [state, action, pending] = useActionState<FormState, FormData>(isSignup ? signUp : logIn, {});
  const [task, setTask] = useState("");
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      setTask(sessionStorage.getItem(CARRIED_TASK) ?? "");
    } catch {}
  }, []);

  return (
    <main className="wrap auth">
      <div className="auth-form">
        <h1>{isSignup ? "Create your account" : "Log in"}</h1>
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
          <button className="button" disabled={pending}>{pending ? "One moment" : isSignup ? "Create account" : "Log in"}</button>
        </form>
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

"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { addTask, type FormState } from "@/app/actions";
import { CARRIED_TASK } from "./carried";
import { Field } from "./Field";

export function AddTask({ today, oldest }: { today: string; oldest: string }) {
  const [request, setRequest] = useState("");
  const [since, setSince] = useState(today);
  const input = useRef<HTMLDivElement>(null);
  const [state, action, pending] = useActionState<FormState, FormData>(async (previous, form) => {
    const next = await addTask(previous, form);
    if (next.ok) {
      setRequest("");
      setSince(today);
      input.current?.querySelector("input")?.focus();
    }
    return next;
  }, {});

  useEffect(() => {
    // Signing up already saved the carried task. When already signed in, put it in the box instead.
    try {
      const task = sessionStorage.getItem(CARRIED_TASK);
      sessionStorage.removeItem(CARRIED_TASK);
      const saved = [...document.querySelectorAll("[data-request]")].some((row) => row.textContent === task?.replace(/\s+/g, " ").trim());
      if (task && !saved) startTransition(() => setRequest(task));
    } catch {}
  }, []);

  return (
    <form action={action} className="add" noValidate>
      <div ref={input}>
        <Field label="Which call are you avoiding?" name="request" maxLength={500} autoComplete="off" placeholder="Pucho mera phone repair hua ya nahi"
          value={request} onChange={(e) => setRequest(e.target.value)} error={state.errors?.request} />
      </div>
      <Field label="Avoiding it since" name="since" type="date" min={oldest} max={today}
        value={since} onChange={(e) => setSince(e.target.value)} error={state.errors?.since} />
      <button className="button" disabled={pending}>{pending ? "Adding" : "Add call"}</button>
      {state.message && <p className="notice" role="alert">{state.message}</p>}
      <p className="sr" role="status">{state.ok ? "Call added." : ""}</p>
    </form>
  );
}

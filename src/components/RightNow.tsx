"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { setRightNow, type FormState } from "@/app/actions";
import { MOST_STATUS, untilWords, type Status } from "@/lib/agents/handling";

const READY = ["Not available", "In a meeting", "Driving", "Sleeping"];
const TIMES = [["60", "1 hour"], ["180", "3 hours"], ["480", "8 hours"], ["", "Until I change it"]];

/** What the AI tells callers right now. The app has the same page. */
export function RightNow({ status }: { status: Status | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(setRightNow, {});
  const mine = !!status && !READY.includes(status.text);
  const [choice, setChoice] = useState(mine ? "own" : status?.text ?? "");
  // React empties a form after its action. Sending it by hand keeps the choice on the page.
  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => action(form));
  }
  return (
    <form action={action} onSubmit={send} className="stack rightnow">
      <p className={status ? "state good" : "state"}>{status ? `Callers hear: ${status.text}${status.until ? `, until ${untilWords(status.until)}` : ""}` : "Nothing special is set"}</p>
      <fieldset>
        <legend>Tell callers</legend>
        <div className="picks">
          {[["", "Nothing special"], ...READY.map((text) => [text, text]), ["own", "My own words"]].map(([value, label]) => (
            <label key={value}><input type="radio" name="choice" value={value} checked={choice === value} onChange={() => setChoice(value)} />{label}</label>
          ))}
        </div>
      </fieldset>
      {choice === "own" && (
        <div className="field">
          <label htmlFor="own">Your own words</label>
          <textarea id="own" name="own" rows={3} dir="auto" maxLength={MOST_STATUS} required defaultValue={mine ? status.text : ""} placeholder="I am at a wedding today. For orders, please call after 7 PM" />
          <p className="hint">Never write a password or OTP. The AI always says it is an AI.</p>
        </div>
      )}
      {choice && (
        <div className="field">
          <label htmlFor="minutes">For how long</label>
          <select id="minutes" name="minutes" defaultValue="">{TIMES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        </div>
      )}
      {state.message && !pending && <p className="notice" role="alert">{state.message}</p>}
      <button className="button" disabled={pending}>{pending ? "Checking" : "Save"}</button>
      <p role="status">{state.ok && !pending ? "Saved. The next call uses this." : ""}</p>
    </form>
  );
}

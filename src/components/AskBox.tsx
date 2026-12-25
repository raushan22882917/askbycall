"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CARRIED_TASK } from "./carried";

/** The words stay in this tab. They are never put in the web address. */
export function AskBox({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const [text, setText] = useState("");
  return (
    <form
      className="ask"
      onSubmit={(event) => {
        event.preventDefault();
        const task = text.trim();
        try {
          if (task) sessionStorage.setItem(CARRIED_TASK, task);
        } catch {
          // Storage can be turned off. The person can type the task again.
        }
        router.push(signedIn ? "/dashboard/to-call" : "/demo");
      }}
    >
      <label htmlFor="ask">Which call are you avoiding?</label>
      <div className="ask-row">
        <input id="ask" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} autoComplete="off" placeholder="Clinic mein kal shaam ka appointment" />
        <button className="button">{signedIn ? "Put it on my list" : "Try it now"}</button>
      </div>
    </form>
  );
}

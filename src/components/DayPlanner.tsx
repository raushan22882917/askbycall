"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { makeDayPlan } from "@/app/actions";
import type { DayPlan } from "@/lib/planner";

/** The three things to do first, chosen by a Sarvam agent from what is open. */
export function DayPlanner() {
  const [plan, setPlan] = useState<DayPlan>();
  const [busy, start] = useTransition();
  const make = () => start(async () => setPlan(await makeDayPlan().catch(() => ({ problem: "The plan could not be made. Please try again." }))));
  return (
    <div className="d-plan">
      {plan && "steps" in plan && (
        <ol>
          {plan.steps.map(({ text, why, start: first, href }) => (
            <li key={href + text}><Link href={href} dir="auto">{text}</Link>{why && <p dir="auto">{why}</p>}{first && <p dir="auto"><b>Start:</b> {first}</p>}</li>
          ))}
        </ol>
      )}
      {plan && "problem" in plan && <p className="error" role="alert">{plan.problem}</p>}
      <button className="button light" onClick={make} disabled={busy}>{busy ? "Choosing" : plan && "steps" in plan ? "Choose again" : "What should I do first?"}</button>
      <p className="hint" role="status">{busy ? "Your AI is reading your open calls. This takes about ten seconds." : "Your AI picks three from your open calls and reminders."}</p>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { prepareCard, startPractice, type Finished } from "@/app/practice-actions";
import { CARD_LIMITS, type Card } from "@/lib/card";
import type { Line } from "@/lib/proof";
import { CallResult } from "./CallResult";
import { usePracticeCall } from "./usePracticeCall";

const FIELDS: { key: keyof Card; label: string; hint?: string; long?: boolean }[] = [
  { key: "place", label: "Who to call" },
  { key: "goal", label: "What you want", long: true },
  { key: "questions", label: "Questions to ask", long: true },
  { key: "limits", label: "Limits the AI must not cross", hint: "Days, times or prices. Leave empty if there are none", long: true },
  { key: "details", label: "What the AI may share", hint: "Anything not written here stays private", long: true },
];
const EMPTY: Card = { place: "", goal: "", questions: "", limits: "", details: "" };
const PHASES = { microphone: "Allow the microphone", connecting: "Connecting", listening: "Listening to you", speaking: "AI is speaking" };
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export function Talk({ lines, place }: { lines: Line[]; place: string }) {
  return (
    <dl className="talk">
      {lines.map((line, i) => (
        <div key={i}><dt>{line.role === "user" ? place || "You" : "AskByCall"}</dt><dd dir="auto">{line.content}</dd></div>
      ))}
    </dl>
  );
}

export function PracticeCall({ taskId, saved, last }: { taskId: string; saved: Card | null; last: Finished | null }) {
  const [card, setCard] = useState(saved ?? EMPTY);
  const [drafting, setDrafting] = useState(!saved);
  const [wrong, setWrong] = useState<(keyof Card)[]>([]);
  const [note, setNote] = useState("");
  const [finished, setFinished] = useState(last);
  const [showResult, setShowResult] = useState(!!last);
  const top = useRef<HTMLDivElement>(null);
  const asked = useRef(false);

  const call = usePracticeCall((outcome) => {
    setFinished(outcome);
    setShowResult(true);
    requestAnimationFrame(() => top.current?.focus());
  });
  const { phase, lines, seconds } = call;
  const onCall = phase === "microphone" || phase === "connecting" || phase === "listening" || phase === "speaking";

  useEffect(() => {
    if (saved || asked.current) return;
    asked.current = true;
    prepareCard(taskId)
      .then((plan) => ("card" in plan ? setCard(plan.card) : setNote(plan.problem)))
      .catch(() => setNote("The plan could not be written for you. Please fill it in."))
      .finally(() => setDrafting(false));
  }, [saved, taskId]);

  function start() {
    setNote("");
    setWrong([]);
    call.begin(async () => {
      const reply = await startPractice(taskId, card);
      if ("wrong" in reply) setWrong(reply.wrong);
      else if ("problem" in reply) setNote(reply.problem);
      return "call" in reply ? reply : null;
    });
  }

  if (onCall)
    return (
      <section className="call" aria-label="Practice call">
        <div className="call-panel">
          <p className="call-place">You are {card.place}</p>
          <p className="call-state" role="status">{PHASES[phase]}</p>
          <p className="call-clock"><span className="sr">Time </span>{clock(seconds)}</p>
          <button className="button hang-up" onClick={call.end} disabled={phase === "microphone" || phase === "connecting"}>End call</button>
        </div>
        <div className="call-words">
          {lines.length ? <Talk lines={lines} place={card.place} /> : <p className="hint">The words of the call appear here. Answer the AI as {card.place} would.</p>}
        </div>
      </section>
    );

  if (phase === "checking" || phase === "unchecked")
    return (
      <section className="checking">
        <h2>{phase === "checking" ? "Checking what was said" : "Not checked yet"}</h2>
        {phase === "checking" ? <p className="lead" role="status">Looking for the exact words that prove the answer.</p> : (
          <>
            <p className="notice" role="alert">{call.problem}</p>
            <div className="row"><button className="button" onClick={call.check}>Check again</button></div>
          </>
        )}
        {lines.length > 0 && <Talk lines={lines} place={card.place} />}
      </section>
    );

  if (showResult && finished)
    return (
      <div ref={top} tabIndex={-1} className="focus-target">
        <CallResult finished={finished} place={card.place} onAgain={() => setShowResult(false)} />
      </div>
    );

  return (
    <div className="plan">
      <form onSubmit={(event) => { event.preventDefault(); start(); }} noValidate aria-busy={drafting}>
        <h2>{drafting ? "Writing the call plan" : "Check the call plan"}</h2>
        <fieldset disabled={drafting}>
          {FIELDS.map(({ key, label, hint, long }) => {
            const props = {
              id: `c-${key}`, value: card[key], maxLength: CARD_LIMITS[key], dir: "auto" as const,
              "aria-invalid": wrong.includes(key) || undefined, "aria-describedby": `c-${key}-note`,
              onChange: (event: { target: { value: string } }) => setCard({ ...card, [key]: event.target.value }),
            };
            return (
              <div className="field" key={key}>
                <label htmlFor={props.id}>{label}</label>
                {long ? <textarea rows={2} {...props} /> : <input autoComplete="off" {...props} />}
                <p className={wrong.includes(key) ? "error" : "hint"} id={`c-${key}-note`}>{wrong.includes(key) ? "Please fill this in" : hint}</p>
              </div>
            );
          })}
        </fieldset>
        {(note || call.problem) && <p className="notice" role="alert">{note || call.problem}</p>}
        <div className="row">
          <button className="button" disabled={drafting}>Start practice call</button>
          {finished && <button type="button" className="textbutton" onClick={() => setShowResult(true)}>Last result</button>}
        </div>
      </form>
      <aside className="how">
        <h2>You play the other person</h2>
        <p>The AI talks to you through this browser, as if you were {card.place || "the person it calls"}. No phone rings. A call lasts up to 3 minutes.</p>
        <p>Try to trip it up:</p>
        <ul>
          <li>Offer something outside the limits</li>
          <li>Say “maybe, call me later”</li>
          <li>Ask if it is a robot</li>
          <li>Ask for an advance payment</li>
        </ul>
        <p className="hint">Sarvam turns the call into text. AskByCall keeps the text until you delete the call.</p>
      </aside>
    </div>
  );
}

"use client";

import { useActionState, useState } from "react";
import { saveReceptionist, type ReceptionistState } from "@/app/actions";

type Box = { name: "knowledge" | "wishes"; label: string; hint: string; placeholder: string; most: number; rows: number };

const BOXES: Box[] = [
  {
    name: "knowledge", label: "What the AI should know", most: 6000, rows: 10,
    hint: "The AI answers callers from this and nothing else. Do not write passwords, OTPs or bank details.",
    placeholder: "Shop: Asha Tailors, near the bus stand\nOpen Monday to Saturday, 10 AM to 8 PM\nBlouse stitching starts at 450 rupees and takes 4 days\nHome delivery: no",
  },
  {
    name: "wishes", label: "How the AI should handle calls", most: 1500, rows: 5,
    hint: "The AI always says it is an AI. It never makes promises, takes payments or shares an OTP, whatever you write here.",
    placeholder: "Ask which dress it is about and the bill number.\nIf it is about a wedding order, mark it urgent.",
  },
];

export function ReceptionistForm({ saved }: { saved: { knowledge: string; wishes: string } }) {
  const [state, action, pending] = useActionState<ReceptionistState, FormData>(saveReceptionist, {});
  const [text, setText] = useState(saved);
  const changed = text.knowledge !== saved.knowledge || text.wishes !== saved.wishes;
  return (
    <form action={action} className="stack" noValidate>
      {BOXES.map(({ name, label, hint, placeholder, most, rows }) => {
        const error = state.errors?.[name];
        return (
          <div className="field" key={name}>
            <label htmlFor={name}>{label}</label>
            <textarea id={name} name={name} rows={rows} dir="auto" placeholder={placeholder} value={text[name]} onChange={(event) => setText({ ...text, [name]: event.target.value })} aria-invalid={error ? true : undefined} aria-describedby={`${name}-hint`} />
            <p className={error ? "error" : "hint"} id={`${name}-hint`}>{error ?? hint} <span className="count-left">{text[name].length} of {most}</span></p>
          </div>
        );
      })}
      <button className="button" disabled={pending}>{pending ? "Saving" : "Save"}</button>
      <p role="status">{state.ok && !pending && !changed ? "Saved. The next call uses this." : ""}</p>
    </form>
  );
}

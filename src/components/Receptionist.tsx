"use client";

import { useActionState, useRef, useState } from "react";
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

const MOST_FILE = 4 * 1024 * 1024;
const inside = (file: File) => new Promise<string>((done, fail) => {
  const reader = new FileReader();
  reader.onload = () => done(String(reader.result).split(",")[1] ?? "");
  reader.onerror = () => fail(reader.error);
  reader.readAsDataURL(file);
});

/** Reads a price list or menu into the box. Nothing is saved until the person has checked it and pressed Save. */
function ReadPaper({ onText }: { onText: (text: string) => void }) {
  const picker = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<{ busy?: boolean; problem?: string; note?: string }>({});
  async function read(file?: File) {
    if (!file) return;
    if (file.size > MOST_FILE) return setState({ problem: "Please choose a file of up to 4 MB." });
    setState({ busy: true });
    try {
      const response = await fetch("/api/paper", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ file: await inside(file) }) });
      const found = await response.json();
      if (!found.text) return setState({ problem: found.problem ?? found.message ?? "This could not be read. Please try again." });
      onText(found.text);
      setState({ note: found.left_out ? "Added below. Some lines were left out, because they were too long or had a code or password. Check it, then press Save." : "Added below. Check the prices and days, then press Save." });
    } catch {
      setState({ problem: "This could not be read. Please check your internet and try again." });
    }
  }
  return (
    <div className="read-paper">
      <input ref={picker} type="file" accept="application/pdf,image/jpeg,image/png" hidden onChange={(event) => { read(event.target.files?.[0]); event.target.value = ""; }} />
      <button type="button" className="button light" disabled={state.busy} onClick={() => picker.current?.click()}>{state.busy ? "Reading" : "Read a price list or menu"}</button>
      <p className={state.problem ? "error" : "hint"} role="status">{state.problem ?? state.note ?? "A photo or PDF, up to 4 MB. Sarvam reads it, and we do not keep the file."}</p>
    </div>
  );
}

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
            {name === "knowledge" && <ReadPaper onText={(found) => setText((now) => ({ ...now, knowledge: [now.knowledge.trim(), found].filter(Boolean).join("\n") }))} />}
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

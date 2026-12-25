"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { deleteTask } from "@/app/actions";

function Confirm() {
  const { pending } = useFormStatus();
  return <button className="textbutton danger" disabled={pending} autoFocus>{pending ? "Deleting" : "Delete"}</button>;
}

export function DeleteTask({ id, request }: { id: string; request: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button className="textbutton" aria-label={`Delete: ${request}`} onClick={() => setAsking(true)}>Delete</button>;
  return (
    <form action={deleteTask} className="confirm" onKeyDown={(e) => e.key === "Escape" && setAsking(false)}>
      <input type="hidden" name="id" value={id} />
      <span>Are you sure?</span>
      <Confirm />
      <button type="button" className="textbutton" onClick={() => setAsking(false)}>Keep</button>
    </form>
  );
}

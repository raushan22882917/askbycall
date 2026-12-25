import Link from "next/link";
import type { CallRow } from "@/lib/dashboard";
import { KINDS, length } from "@/lib/figures";

const STATUS: Record<string, string> = { done: "Done", partly: "Partly done", not_done: "Not done", no_answer: "No answer" };

/** One line for each call: who, what they said, when. */
export function CallList({ calls }: { calls: CallRow[] }) {
  return (
    <ol className="d-calls">
      {calls.map((call) => (
        <li key={call.id}>
          <Link href={`/dashboard/history/${call.id}`}>
            <span className="d-who">
              <b dir="auto">{call.who ?? call.number ?? (call.kind === "phone" ? "Hidden number" : "You")}</b>
              <span>{KINDS[call.kind]}</span>
            </span>
            <span className="d-said" dir="auto">
              {call.urgency === "urgent" && <b className="d-tag urgent">Urgent</b>}
              {call.urgency === "soon" && <b className="d-tag soon">Soon</b>}
              {call.status && STATUS[call.status] && <b className="d-tag">{STATUS[call.status]}</b>}
              {call.summary ?? (call.running ? "Still going on" : "The report is not written yet. Open the call to write it.")}
            </span>
            <span className="d-when"><span>{call.at}</span>{call.seconds !== null && <span>{length(call.seconds)}</span>}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

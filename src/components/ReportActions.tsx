"use client";

import { useState } from "react";
import type { Report } from "@/lib/agents/types";
import { calendarFile, entryFrom, googleLink, reportText, type About } from "@/lib/event";

/** Puts the day of a report in a calendar, and sends the report to someone. Both happen only when the person presses. */
export function ReportActions({ id, report, about, called, today }: { id: string; report: Report; about: About; /** The day of the call in India, for words such as "tomorrow". */ called: string; today: string }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const entry = entryFrom(report, about, called, today);

  function save() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([calendarFile(entry!, id)], { type: "text/calendar;charset=utf-8" }));
    link.download = "askbycall.ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    setNote("The calendar file is saved. Open it to add the entry.");
  }
  async function share() {
    setNote("");
    const text = reportText(report, about);
    try {
      if (navigator.share) return await navigator.share({ title: "AskByCall report", text });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setNote("The report is copied. Paste it into a message.");
    } catch {
      setNote("Sharing is not possible in this browser.");
    }
  }
  return (
    <div className="report-acts">
      <div className="row wraps">
        {entry && <button type="button" className="button light" aria-expanded={open} onClick={() => { setOpen(!open); setNote(""); }}>Add to calendar</button>}
        <button type="button" className="button light" onClick={share}>Share</button>
      </div>
      {entry && open && (
        <div className="which">
          <p className="meta">{entry.title}, {new Date(`${entry.day}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}{entry.at === null ? ", all day" : ` at ${new Date(entry.at * 60_000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" })}`}</p>
          <div className="row wraps">
            <a className="button light link" href={googleLink(entry)} target="_blank" rel="noreferrer">Google Calendar</a>
            <button type="button" className="button light" onClick={save}>Apple or Outlook</button>
          </div>
        </div>
      )}
      <p className="hint" role="status">{note}</p>
    </div>
  );
}

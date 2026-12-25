"use client";

import { useState, type KeyboardEvent } from "react";
import { ticks, type Bar } from "@/lib/figures";

const short = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const name = ({ from, to }: Bar) => (from === to ? short(from) : `${short(from)} to ${short(to)}`);

/** Calls over time. Point at a bar, or use the arrow keys, to read its numbers. */
export function CallsChart({ bars, label }: { bars: Bar[]; label: string }) {
  const [at, setAt] = useState<number | null>(null);
  const scale = ticks(Math.max(...bars.map(({ phone, app }) => phone + app)));
  const top = scale[scale.length - 1];
  const every = Math.ceil(bars.length / 5);
  const read = at === null ? null : bars[at];

  function onKeyDown(event: KeyboardEvent) {
    const to = { ArrowLeft: (at ?? bars.length) - 1, ArrowRight: (at ?? -1) + 1, Home: 0, End: bars.length - 1 }[event.key];
    if (to === undefined) return void (event.key === "Escape" && setAt(null));
    event.preventDefault();
    setAt(Math.min(bars.length - 1, Math.max(0, to)));
  }

  return (
    <div className="d-chart">
      <ul className="d-legend" aria-hidden="true"><li className="phone">Phone calls answered</li><li className="app">Talks in the app</li></ul>
      <div className="d-plot" tabIndex={0} role="group" aria-label={`${label}. Use the left and right arrow keys to read each bar.`} onKeyDown={onKeyDown} onFocus={() => setAt((now) => now ?? bars.length - 1)} onBlur={() => setAt(null)} onPointerLeave={() => setAt(null)}>
        <div className="d-grid" aria-hidden="true">{scale.map((value) => <span key={value} style={{ bottom: `${(value / top) * 100}%` }}>{value}</span>)}</div>
        <div className="d-bars" aria-hidden="true">
          {bars.map((bar, i) => (
            <div key={bar.from} data-on={i === at || undefined} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}>
              {bar.app > 0 && <i className="app" style={{ height: `${(bar.app / top) * 100}%` }} />}
              {bar.phone > 0 && <i className="phone" style={{ height: `${(bar.phone / top) * 100}%` }} />}
            </div>
          ))}
        </div>
        <div className="d-days" aria-hidden="true">{bars.map((bar, i) => <span key={bar.from}>{(bars.length - 1 - i) % every === 0 ? short(bar.from) : ""}</span>)}</div>
        {read && at !== null && (
          <div className="d-tip" style={{ left: `${((at + 0.5) / bars.length) * 100}%` }} data-side={at < bars.length / 2 ? "right" : "left"}>
            <p>{name(read)}</p>
            <p className="phone"><b>{read.phone}</b> phone</p>
            <p className="app"><b>{read.app}</b> in the app</p>
          </div>
        )}
        <p className="sr" role="status">{read ? `${name(read)}: ${read.phone} phone, ${read.app} in the app` : ""}</p>
      </div>
      <details className="d-table">
        <summary>Show as a table</summary>
        <table>
          <thead><tr><th>{bars[0]?.from === bars[0]?.to ? "Day" : "Week"}</th><th>Phone</th><th>In the app</th></tr></thead>
          <tbody>{[...bars].reverse().map((bar) => <tr key={bar.from}><td>{name(bar)}</td><td>{bar.phone}</td><td>{bar.app}</td></tr>)}</tbody>
        </table>
      </details>
    </div>
  );
}

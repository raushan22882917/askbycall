import type { Finished } from "@/app/practice-actions";
import { Talk } from "./PracticeCall";

const HEADINGS = { not_sure: "Not sure, please check", not_done: "Not done" };

export function CallResult({ finished: { result, lines }, place, onAgain }: { finished: Finished; place: string; onAgain: () => void }) {
  const facts = [["When", result.when], ["Price", result.price], ["Next step", result.next_step]].filter(([, value]) => value);
  return (
    <section className="result">
      <div className="slip">
        <div className="result-head">
          {result.status === "done"
            ? <h2><span className="stamp" lang="hi">हो गया</span><span className="sr"> Done</span></h2>
            : <h2 className={`state ${result.status === "not_done" ? "error-state" : ""}`}>{HEADINGS[result.status]}</h2>}
          <p className="meta">Practice result. No real call was made</p>
        </div>
        <p className="answer" dir="auto">{result.answer}</p>
        {result.why && <p className="why">{result.why}</p>}
        {facts.length > 0 && <dl className="facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd dir="auto">{value}</dd></div>)}</dl>}
        {result.proof && (
          <div className="proof-box">
            <p className="meta">{result.status === "done" ? "The proof" : "The closest answer, not enough to be sure"}</p>
            {result.proof.asked && <p dir="auto">{result.proof.asked}</p>}
            <p dir="auto"><span className={result.status === "done" ? "proof" : ""}>{result.proof.line}</span></p>
          </div>
        )}
      </div>
      <div className="row"><button className="button" onClick={onAgain}>Practise again</button></div>
      {lines.length > 0 && <><h2 className="talk-title">Everything that was said</h2><Talk lines={lines} place={place} /></>}
    </section>
  );
}

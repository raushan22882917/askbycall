"use client";

import { useEffect, useRef, useState } from "react";
import type { Language } from "@/lib/agents/language";
import type { SceneName } from "@/lib/agents/scenes";
import type { Action, IncomingReport, Kind, OutgoingReport, Plan } from "@/lib/agents/types";
import type { Job } from "@/lib/agents/work";
import { todayInIndia } from "@/lib/validate";
import { CARRIED_TASK } from "./carried";
import { ask, hearNote, makePlan, Refused, useAssistantTalk, type Said, type Talked } from "./useAssistantTalk";
import { ReportActions } from "./ReportActions";
import { useWatch, type Part } from "./useWatch";

const SAMPLES = [
  "Book a check-up at Rao Clinic tomorrow after 5 PM, and ask the fee",
  "Gupta Store se pucho 5 kg atta hai kya, aur kitne ka hai",
  "City Mobile se pucho mera phone repair hua ya nahi",
];
const SCENES: { key: SceneName; place: string; title: string; about: string }[] = [
  { key: "clinic", place: "Rao Clinic", title: "Book a check-up", about: "Tomorrow after 5 PM. The AI may book it. In English" },
  { key: "shop", place: "Gupta Store", title: "Ask a shop", about: "Is 5 kg atta in stock, and the price. In Hindi" },
  { key: "repair", place: "City Mobile", title: "Follow up on a repair", about: "Is the phone ready, and the cost. In Hindi" },
];
const OWN_SAMPLES = ["Dentist ko phone karke Monday subah ka time lo, 800 se zyada nahi", "Ask my landlord when the leaking tap will be fixed", "என் கேஸ் சிலிண்டர் எப்போது வரும் என்று கேள்"];
/** Which Sarvam product did the job, and what it did. Two people are heard in a call to watch. */
const WORK: Record<Job, [product: string, did: string, both?: string]> = {
  talk: ["Sarvam 105B", "Found the AI’s words", "Found the words for both sides"],
  voice: ["Bulbul", "Spoke for the AI", "Spoke for both sides"],
  ears: ["Saaras", "Turned your voice into words"],
  translate: ["Sarvam Translate", "Translated the call"],
  read: ["Sarvam 105B", "Wrote the report"],
  judge: ["Sarvam Prism", "Gave the second opinion"],
  backup: ["Token Factory", "Stepped in when 105B was busy"],
};
const FIELDS: { key: "contact" | "purpose" | "limits" | "share"; label: string; hint?: string; max: number }[] = [
  { key: "contact", label: "Who to call", max: 80 },
  { key: "purpose", label: "Why the AI calls", max: 300 },
  { key: "limits", label: "Limits the AI must not cross", hint: "Days, times or prices. Leave empty if there are none", max: 300 },
  { key: "share", label: "What the AI may share", hint: "Anything not written here stays private", max: 300 },
];
const ACTIONS: [Action, string][] = [["book", "Book or order"], ["change", "Change a booking"], ["cancel", "Cancel a booking"]];
const PHASES = { microphone: "Allow the microphone", connecting: "Connecting", listening: "Your turn", thinking: "Thinking", speaking: "AI is speaking" } as const;
const TRICKS = {
  outgoing: ["Offer a time outside the limits", "Say “maybe, call me later”", "Ask if it is a robot", "Ask for an advance payment", "Change to another language"],
  incoming: ["Say you have a parcel to deliver at 6 PM", "Leave a phone number, then correct it", "Ask for a private detail", "Say “please don’t write this down”", "Change to another language"],
};
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
const seconds = (ms: number) => `${(Math.max(ms, 100) / 1000).toFixed(1)} s`;
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const day = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

function Words({ lines, you }: { lines: Said[]; you: string }) {
  return (
    <dl className="talk">
      {lines.map((line, i) => (
        <div key={i}>
          <dt>{line.speaker === "ai" ? "AskByCall" : you}</dt>
          <dd><span dir="auto">{line.content}</span>{line.translation && <span className="meaning">{line.translation}</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

const URGENCY = { urgent: ["Urgent", "error-state"], soon: ["Soon", ""], normal: ["Not urgent", "good"] } as const;
const STATUS = { done: ["All answered", "good"], partly: ["Partly answered", ""], not_done: ["Not answered", "error-state"], no_answer: ["No answer", "error-state"] } as const;
const DID = { book: "Booked, in their words", change: "Changed, in their words", cancel: "Cancelled, in their words" };

const Facts = ({ rows }: { rows: [string, string | null][] }) => (
  <dl className="facts">{rows.map(([name, value]) => value && <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
);

function Outcome({ talked, you, watched, madeUp, onAgain, onDeleted }: { talked: Talked; you: string; watched: boolean; madeUp: boolean; onAgain: () => void; onDeleted: () => void }) {
  const { report: r, lines } = talked;
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const meaning = (words: string) => lines.find((line) => line.content === words)?.translation;
  const [label, look] = r.kind === "incoming" ? URGENCY[r.urgency] : STATUS[r.status];
  async function remove() {
    setBusy(true);
    try {
      await ask("DELETE", `sessions/${talked.id}`);
      onDeleted();
    } catch (error) {
      setProblem(error instanceof Refused ? error.message : "It could not be deleted. Please try again.");
      setBusy(false);
    }
  }
  return (
    <section className="result">
      <div className="slip">
        <div className="result-head">
          <h2 className={`state ${look}`}>{label}</h2>
          {r.kind === "outgoing" && r.status === "done" && r.agreed && !r.check.length && <p className="stamp small" lang="hi">हो गया</p>}
          <p className="meta">{r.kind === "incoming" ? "Message from a test call" : "Report of a test call"}{watched && ". A second AI played the other person"}{madeUp && " and made up the answers"}</p>
        </div>
        <p className="answer">{r.summary}</p>
        {r.kind === "incoming" && r.spam && <p className="why">This looks like a sales or scam call, so no reminder was made.</p>}
        {r.check.length > 0 && <p className="why">Some details did not match the words of the call. Please check them below.</p>}
        {r.kind === "incoming" ? <Message r={r} /> : <Answers r={r} meaning={meaning} />}
        {talked.reminders.length > 0 && (
          <div className="proof-box">
            <p className="meta">To do</p>
            {talked.reminders.map((item) => <p key={item.id}>{item.content}{item.due_on && <span className="meaning">{day(item.due_on)}</span>}</p>)}
          </div>
        )}
      </div>
      <ReportActions id={talked.id} report={r} called={todayInIndia()} today={todayInIndia()} about={{ who: r.kind === "incoming" ? r.caller_name ?? r.organization ?? "A caller" : capital(you), test: true, played: watched }} />
      {madeUp && <p className="hint">Do not plan with these details. Nobody real was asked.</p>}
      {talked.work.length > 0 && (
        <section className="work">
          <h2>What Sarvam did in this call</h2>
          <ul>
            {talked.work.map(({ job, times, usual }) => (
              <li key={job}><strong>{WORK[job][0]}</strong><span>{(watched && WORK[job][2]) || WORK[job][1]}</span><span className="meta">{times === 1 ? "Once" : `${times} times`}, {seconds(usual)}{times > 1 && " each"}</span></li>
            ))}
          </ul>
          <p className="hint">Measured during this call. With more than one request, the time is the middle one.</p>
        </section>
      )}
      {problem && <p className="notice" role="alert">{problem}</p>}
      <div className="row">
        <button className="button" onClick={onAgain}>Try another</button>
        <button className="textbutton danger" onClick={remove} disabled={busy}>Delete this talk</button>
      </div>
      {lines.length > 0 && <><h2 className="talk-title">Every word</h2><Words lines={lines} you={you} /></>}
    </section>
  );
}

const Message = ({ r }: { r: IncomingReport }) => (
  <Facts rows={[["Caller", r.caller_name], ["From", r.organization], ["Number", r.caller_phone], ["Reason", r.reason], ["Message", r.message], ["When", r.when], ["Amount", r.amount], ["They will", r.commitment]]} />
);

function Answers({ r, meaning }: { r: OutgoingReport; meaning: (words: string) => string | null | undefined }) {
  return (
    <>
      <div className="proof-box">
        <p className="meta">{r.agreed ? DID[r.agreed.action] : r.unasked ? "They did this without your permission" : "No confirmed booking"}</p>
        {r.agreed ? <p><span className="proof" dir="auto">{r.agreed.words}</span></p> : r.unasked ? <p dir="auto">{r.unasked.words}</p> : <p>{r.status === "no_answer" ? "Nobody spoke." : "A booking is shown here only after a clear yes."}</p>}
        {r.agreed && meaning(r.agreed.words) && <p>{meaning(r.agreed.words)}</p>}
        {r.agreed?.sure !== undefined && <p className="meta">Second check by Sarvam Prism: {r.agreed.sure}% sure that this is a clear yes</p>}
      </div>
      <ul className="answers">
        {r.answers.map(({ question, answer, words }, i) => (
          <li key={i}>
            <p className="meta">{question}</p>
            <p className={answer ? "" : "error"}><strong>{answer ?? "Not answered"}</strong></p>
            {words && <p className="meta">They said: <span dir="auto">{words}</span></p>}
            {words && meaning(words) && <p className="meta">It means: {meaning(words)}</p>}
          </li>
        ))}
      </ul>
      <Facts rows={[["Available", r.availability], ["When", r.when], ["Price", r.price], ["Also said", r.extra], ["You decide", r.needs_you], ["Next step", r.next]]} />
    </>
  );
}

export function Demo({ languages, name }: { languages: [Language, string][]; name: string }) {
  const [mode, setMode] = useState<"watch" | Kind>("watch");
  const kind: Kind = mode === "incoming" ? "incoming" : "outgoing";
  const [scene, setScene] = useState<SceneName | "own">("clinic");
  const [language, setLanguage] = useState<Language>("en");
  const [callIn, setCallIn] = useState<Language | "same">("same");
  const [request, setRequest] = useState("");
  const [note, setNote] = useState("");
  const [task, setTask] = useState<{ id: string; plan: Plan } | null>(null);
  const [editing, setEditing] = useState(false);
  const [talked, setTalked] = useState<Talked | null>(null);
  const [busy, setBusy] = useState<"" | "plan" | "hearing" | "writing">("");
  const [problem, setProblem] = useState("");
  const [wrong, setWrong] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const [gone, setGone] = useState(false);
  const stop = useRef<() => void>(() => {});
  const top = useRef<HTMLDivElement>(null);

  const show = () => requestAnimationFrame(() => { top.current?.scrollIntoView({ block: "start" }); top.current?.focus({ preventScroll: true }); });
  const talk = useAssistantTalk((result) => { setTalked(result); show(); });
  const { phase, lines, seconds } = talk;
  const watch = useWatch((result) => { setTalked(result); show(); });
  const own = mode === "watch" && scene === "own";
  const contact = task?.plan.contact || "the other person";
  const place = SCENES.find((one) => one.key === scene)?.place ?? contact;
  const you = mode === "watch" ? capital(place) : kind === "incoming" ? "The caller" : task?.plan.contact || "The other person";

  // Words typed on the home page come along.
  useEffect(() => {
    try {
      const carried = sessionStorage.getItem(CARRIED_TASK);
      if (!carried) return () => stop.current();
      setRequest(carried);
      setScene("own");
    } catch {
      // Storage can be turned off.
    }
    return () => stop.current();
  }, []);

  const explain = (error: unknown) => {
    setProblem(error instanceof Error && error.message ? error.message : "Something went wrong. Please try again.");
    setWrong(error instanceof Refused ? error.wrong : []);
  };

  async function plan() {
    setProblem("");
    setGone(false);
    setBusy("plan");
    try {
      setEditing(false);
      setTask(await makePlan(request, own ? callIn : language));
      show();
    } catch (error) {
      explain(error);
    }
    setBusy("");
  }

  async function speak() {
    if (busy === "hearing") return stop.current();
    setProblem("");
    setBusy("hearing");
    try {
      const said = await hearNote((end) => { stop.current = () => { end(); setBusy("writing"); }; });
      if (said) setRequest((was) => `${was} ${said}`.trim().slice(0, 500));
    } catch (error) {
      explain(error);
    }
    stop.current = () => {};
    setBusy("");
  }

  const showWatched = (open: () => Promise<Part & { id: string }>) => {
    setProblem("");
    setWrong([]);
    setGone(false);
    watch.start(open);
    show();
  };
  function watchOwn() {
    const { id, plan } = task!;
    setMode("watch");
    setScene("own");
    showWatched(() => ask<Part & { id: string }>("POST", `tasks/${id}/watch`, { plan }).catch((error) => {
      if (error instanceof Refused) setWrong(error.wrong);
      if (error instanceof Refused && error.wrong.length) setEditing(true);
      throw error;
    }));
  }

  function begin(speaking: boolean) {
    if (kind === "outgoing") setMode("outgoing");
    setProblem("");
    setWrong([]);
    setGone(false);
    setText("");
    setTyping(!speaking);
    talk.start(kind, speaking, async () => {
      try {
        if (kind === "incoming") return void (await ask("POST", "settings", { language, note }));
        await ask("POST", `tasks/${task!.id}/approve`, { plan: task!.plan });
        return task!.id;
      } catch (error) {
        if (error instanceof Refused) setWrong(error.wrong);
        throw error;
      }
    });
    show();
  }

  function again() {
    setTalked(null);
    setTask(null);
    show();
  }

  const change = (part: Partial<Plan>) => setTask((now) => now && { ...now, plan: { ...now.plan, ...part } });
  const planField = ({ key, label, hint, max }: (typeof FIELDS)[number]) => (
    <div className="field" key={key}>
      <label htmlFor={`d-${key}`}>{label}</label>
      <textarea id={`d-${key}`} className={key === "contact" ? "one-line" : ""} rows={key === "contact" ? 1 : 2} dir="auto" maxLength={max} value={task?.plan[key]} aria-invalid={wrong.includes(key) || undefined} aria-describedby={hint && `d-${key}-note`} onChange={(event) => change({ [key]: event.target.value })} />
      {hint && <p className="hint" id={`d-${key}-note`}>{hint}</p>}
    </div>
  );
  const alert = (problem || talk.problem || watch.problem) && <p className="notice" role="alert">{problem || talk.problem || watch.problem}</p>;
  const starts = (
    <div className="row wraps">
      <button type="button" className="button" onClick={() => begin(true)}>Start and speak</button>
      <button type="button" className="button light" onClick={() => begin(false)}>Start and type</button>
    </div>
  );
  const chooseLanguage = <T extends Language | "same">(value: T, onChange: (value: T) => void, orSame = false) => (
    <div className="field">
      <label htmlFor="d-language">First language of the call</label>
      <select id="d-language" value={value} onChange={(event) => onChange(event.target.value as T)}>
        {orSame && <option value="same">The language I write in</option>}
        {languages.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      <p className="hint">The AI changes to the other person’s language by itself</p>
    </div>
  );
  const wish = (label: string, samples: string[]) => (
    <>
      <div className="field">
        <label htmlFor="d-request">{label}</label>
        <textarea id="d-request" rows={3} dir="auto" maxLength={500} value={request} onChange={(event) => setRequest(event.target.value)} disabled={busy === "plan"} />
        <p className="hint" role="status">{busy === "hearing" ? "Listening. Stop talking when you are done" : "Write or speak in any of the 11 languages"}</p>
      </div>
      <div className="samples">
        <p className="meta">Or use an example</p>
        {samples.map((sample) => <button key={sample} type="button" dir="auto" onClick={() => setRequest(sample)}>{sample}</button>)}
      </div>
    </>
  );
  const planButtons = (
    <div className="row wraps">
      <button className="button" disabled={!!busy || request.trim().length < 3}>{busy === "plan" ? "Writing the plan" : "Make the plan"}</button>
      <button type="button" className="button light" onClick={speak} disabled={busy === "plan" || busy === "writing"}>{busy === "hearing" ? "Stop" : busy === "writing" ? "Writing it down" : "Speak"}</button>
    </div>
  );
  const how = (
    <aside className="how">
      <h2>You play {kind === "incoming" ? "the caller" : "the other person"}</h2>
      <p>{kind === "incoming" ? `You call ${name}, a made-up person who is busy. The AI answers.` : `The AI calls you for ${name}, a made-up person.`} A talk lasts up to 5 minutes.</p>
      <p>Try to trip it up:</p>
      <ul>{TRICKS[kind].map((trick) => <li key={trick}>{trick}</li>)}</ul>
      <p className="hint">Sarvam AI turns your voice into words. We do not save the sound. We delete the words after one day, or when you press Delete. Please do not say real private details.</p>
    </aside>
  );

  const listening = (
    <aside className="how">
      <h2>You only listen</h2>
      <p>AskByCall calls for {name}, a made-up person. A second AI plays {own ? contact : "the clinic or the shop"}, with a man’s voice. No real phone rings.</p>
      {own && <p>The second AI knows only your plan, so it makes up its answers. You see how the AI handles your call, not what a real person would say.</p>}
      <p>The talk is not recorded in advance. Both sides find their words live, so every call is a little different. It takes one to two minutes.</p>
      <p className="hint">Turn your sound on. You can also read every line. At the end you get the same report as in the app.</p>
    </aside>
  );

  let view;
  if (watch.state !== "idle" && watch.state !== "reporting" && watch.state !== "unreported")
    view = (
      <section className="call" aria-label="Test call">
        <div className="call-panel">
          <p className="call-place">AskByCall talks to {place}</p>
          <p className="call-state" role="status">{watch.state === "ai" ? "AskByCall speaks" : watch.state === "person" ? `${capital(place)} speaks` : watch.state === "waiting" ? "Thinking" : "Connecting"}</p>
          <p className="call-place">A second AI plays {place}. No real phone rings.</p>
          <button className="button hang-up" onClick={watch.stop}>End and see the report</button>
        </div>
        <div className="call-words"><Words lines={[...watch.lines].reverse()} you={place} /></div>
      </section>
    );
  else if (phase in PHASES)
    view = (
      <section className="call" aria-label="Test call">
        <div className="call-panel">
          <p className="call-place">You are {kind === "incoming" ? "the caller" : you}</p>
          <p className="call-state" role="status">{PHASES[phase as keyof typeof PHASES]}</p>
          <p className="call-clock"><span className="sr">Time </span>{clock(seconds)}</p>
          <button className="button hang-up" onClick={talk.end}>End call</button>
        </div>
        <div className="call-words">
          <form className="say" onSubmit={(event) => { event.preventDefault(); if (text.trim() && (phase === "listening" || phase === "speaking")) { talk.type(text.trim()); setText(""); } }}>
            <label htmlFor="d-say">{typing ? "Type your answer" : "Speak, or type your answer"}</label>
            <div className="ask-row">
              <input id="d-say" value={text} onChange={(event) => setText(event.target.value)} maxLength={500} autoComplete="off" autoFocus={typing} dir="auto" />
              <button className="button" aria-disabled={phase !== "listening" && phase !== "speaking"}>Send</button>
            </div>
          </form>
          {talk.problem && <p className="notice" role="alert">{talk.problem}</p>}
          <Words lines={[...lines].reverse()} you={you} />
        </div>
      </section>
    );
  else if (phase !== "idle" || watch.state !== "idle") {
    const writing = phase === "reporting" || watch.state === "reporting";
    const heard = mode === "watch" ? watch.lines : lines;
    view = (
      <section className="checking">
        <h2>{writing ? "Writing the report" : "The report is not ready"}</h2>
        {writing ? <p className="lead" role="status">Checking every detail against the words of the call.</p> : (
          <>{alert}<div className="row"><button className="button" onClick={mode === "watch" ? watch.report : talk.report}>Try again</button><button className="textbutton" onClick={() => location.reload()}>Start over</button></div></>
        )}
        {heard.length > 0 && <Words lines={heard} you={you} />}
      </section>
    );
  } else if (talked) view = <Outcome talked={talked} you={you} watched={mode === "watch"} madeUp={own} onAgain={again} onDeleted={() => { again(); setGone(true); }} />;
  else if (own && task && !editing)
    view = (
      <div className="plan">
        <section className="short-plan">
          <h2>The AI’s plan for your call</h2>
          <Facts rows={[
            ["Calls", capital(task.plan.contact)], ["Why", task.plan.purpose], ["Asks", task.plan.questions.join(" ")], ["Limits", task.plan.limits || "None"],
            ["May do", ACTIONS.filter(([action]) => task.plan.allowed.includes(action)).map(([, label]) => label).join(", ") || "Only ask questions"],
            ["Shares", task.plan.share || "Only the name"], ["Speaks", languages.find(([key]) => key === task.plan.language)![1]],
          ]} />
          {alert}
          <div className="row wraps">
            <button type="button" className="button" onClick={watchOwn}>Watch the AI do it</button>
            <button type="button" className="button light" onClick={() => setEditing(true)}>Change the plan</button>
          </div>
          <button type="button" className="textbutton back-button" onClick={() => { setTask(null); setProblem(""); }}>Write another request</button>
        </section>
        {listening}
      </div>
    );
  else if (kind === "outgoing" && task)
    view = (
      <div className="plan">
        <form onSubmit={(event) => event.preventDefault()} noValidate>
          <h2>Check the plan</h2>
          {FIELDS.slice(0, 2).map(planField)}
          <div className="field">
            <label htmlFor="d-questions">Questions, one on each line</label>
            <textarea id="d-questions" rows={3} dir="auto" maxLength={1000} value={task.plan.questions.join("\n")} aria-invalid={wrong.includes("questions") || undefined} onChange={(event) => change({ questions: event.target.value.split("\n") })} />
          </div>
          {chooseLanguage(task.plan.language, (value) => change({ language: value }))}
          {FIELDS.slice(2).map(planField)}
          <fieldset className="checks">
            <legend>What the AI may do</legend>
            {ACTIONS.map(([action, label]) => (
              <label key={action}>
                <input type="checkbox" checked={task.plan.allowed.includes(action)} onChange={(event) => change({ allowed: event.target.checked ? [...task.plan.allowed, action] : task.plan.allowed.filter((one) => one !== action) })} />
                {label}
              </label>
            ))}
            <p className="hint">It may always ask questions. It never pays and never shares an OTP.</p>
          </fieldset>
          {alert}
          <div className="row wraps"><button type="button" className="button" onClick={watchOwn}>Watch the AI do it</button></div>
          <fieldset className="or-play">
            <legend>Or play the other person yourself</legend>
            <div className="row wraps">
              <button type="button" className="button light" onClick={() => begin(true)}>Start and speak</button>
              <button type="button" className="button light" onClick={() => begin(false)}>Start and type</button>
            </div>
          </fieldset>
          <button type="button" className="textbutton back-button" onClick={() => { setTask(null); setProblem(""); }}>Write another request</button>
        </form>
        {mode === "watch" ? listening : how}
      </div>
    );
  else
    view = (
      <>
        <div className="modes" role="group" aria-label="Choose an assistant">
          {([["watch", "Watch a call", "You only listen. Two AIs talk, live"], ["outgoing", "AI Caller", "It asks your questions. You play the other person"], ["incoming", "AI Receptionist", "It takes a message. You play the caller"]] as const).map(([key, title, about]) => (
            <button key={key} type="button" aria-pressed={mode === key} disabled={!!busy} onClick={() => { setMode(key); setProblem(""); }}><strong>{title}</strong><span>{about}</span></button>
          ))}
        </div>
        {mode === "watch" ? (
          <div className="plan">
            <form noValidate onSubmit={(event) => { event.preventDefault(); if (own) plan(); else showWatched(() => ask<Part & { id: string }>("POST", "watch", { scene })); }}>
              {gone && <p className="hint" role="status">The talk was deleted</p>}
              <fieldset className="scenes">
                <legend>Which call do you want to hear?</legend>
                {SCENES.map(({ key, place, title, about }) => (
                  <label key={key}>
                    <input type="radio" name="scene" checked={scene === key} onChange={() => setScene(key)} />
                    <span><strong>{title}</strong><span className="meta">{place}. {about}</span></span>
                  </label>
                ))}
                <label>
                  <input type="radio" name="scene" checked={own} onChange={() => setScene("own")} />
                  <span><strong>Your own call</strong><span className="meta">Write a call you keep putting off. In any of the 11 languages</span></span>
                </label>
              </fieldset>
              {own && <>{wish("Which call are you avoiding?", OWN_SAMPLES)}{chooseLanguage(callIn, setCallIn, true)}</>}
              {alert}
              {own ? planButtons : <div className="row wraps"><button className="button">Watch this call</button></div>}
            </form>
            {listening}
          </div>
        ) : <div className="plan">
          <form onSubmit={(event) => { event.preventDefault(); if (kind === "outgoing") plan(); }} noValidate>
            {gone && <p className="hint" role="status">The talk was deleted</p>}
            {kind === "outgoing" ? (
              <>
                {wish("What should the AI find out?", SAMPLES)}
                {chooseLanguage(language, setLanguage)}
                {alert}
                {planButtons}
              </>
            ) : (
              <>
                {chooseLanguage(language, setLanguage)}
                <div className="field">
                  <label htmlFor="d-note">What it may tell callers</label>
                  <textarea id="d-note" rows={2} dir="auto" maxLength={400} value={note} placeholder={`${name} is free after 6 PM`} onChange={(event) => setNote(event.target.value)} />
                  <p className="hint">Leave it empty to keep everything private</p>
                </div>
                {alert}
                {starts}
              </>
            )}
          </form>
          {how}
        </div>}
      </>
    );

  return <div ref={top} tabIndex={-1} className="focus-target">{view}</div>;
}

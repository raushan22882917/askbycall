"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Kind, Plan, Report } from "@/lib/agents/types";
import type { Work } from "@/lib/agents/work";
import { makeEars, THINKING } from "../../mobile/src/lib/ears"; // The same ears as in the Android app.
import { openSound, SoundProblem, type Sound } from "./microphone";

export type Phase = "idle" | "microphone" | "connecting" | "listening" | "thinking" | "speaking" | "reporting" | "unreported";
export type Said = { speaker: "ai" | "person"; content: string; translation?: string | null };
export type Talked = { id: string; kind: Kind; report: Report; work: Work[]; lines: Said[]; reminders: { id: string; content: string; due_on: string | null }[] };
type Turn = { turn: number; say: string; heard?: string | null; end: boolean; audio: string | null };

const SILENCE = 9 / 0.04; // After 9 quiet seconds the AI asks if you are there.

export class Refused extends Error {
  constructor(message: string, readonly wrong: string[] = [], readonly over = false) { super(message); }
}

export async function ask<T>(method: "POST" | "DELETE", path: string, body?: object): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/demo/${path}`, { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
  } catch {
    throw new Refused("The internet connection was lost. Please try again.");
  }
  const reply = await response.json().catch(() => ({}));
  const message = reply.message ?? reply.problem ?? reply.errors?.request;
  if (reply.wrong?.length) throw new Refused("Please fill in the marked fields.", reply.wrong);
  if (!response.ok || message) throw new Refused(message ?? "Something went wrong. Please try again.", [], response.status === 401 || response.status === 429);
  return reply;
}

export const makePlan = async (request: string, language: string) => {
  const { id } = await ask<{ id: string }>("POST", "tasks", { request, language });
  const response = await fetch(`/api/demo/tasks/${id}`);
  if (!response.ok) throw new Refused("The plan could not be opened. Please try again.");
  return { id, plan: ((await response.json()) as { plan: Plan }).plan };
};

export const words = (error: unknown) => (error instanceof Refused || error instanceof SoundProblem ? error.message : "Something went wrong. Please try again.");

/** Words for the request box. It stops by itself when the person stops talking. Stop keeps what was already said. */
export async function hearNote(onReady: (stop: () => void) => void) {
  const ears = makeEars(THINKING);
  let finish: (audio: string | null) => void = () => {};
  const said = new Promise<string | null>((done) => (finish = done));
  const sound = await openSound((piece) => {
    const heard = ears.hear(piece);
    if (heard.type === "said") finish(btoa(heard.sound));
  });
  onReady(() => finish(btoa(ears.finish()) || null));
  const audio = await said;
  sound.close();
  return audio && (await ask<{ text: string }>("POST", "voice-note", { audio })).text;
}

/** One talk with an assistant: it listens until you stop, sends that to our server, and plays the answer. */
export function useAssistantTalk(onDone: (talked: Talked) => void) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [problem, setProblem] = useState("");
  const [lines, setLines] = useState<Said[]>([]);
  const [seconds, setSeconds] = useState(0);
  const call = useRef<{ end: () => void; type: (text: string) => void; drop: () => void } | null>(null);
  const last = useRef("");
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });

  const live = phase === "listening" || phase === "thinking" || phase === "speaking";
  useEffect(() => {
    if (!live) return;
    const began = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - began) / 1000)), 500);
    return () => clearInterval(timer);
  }, [live]);

  // Leaving the page switches the microphone off.
  useEffect(() => () => call.current?.drop(), []);

  const report = useCallback(async () => {
    setPhase("reporting");
    try {
      const talked = await ask<Talked>("POST", `sessions/${last.current}/finish`, {});
      setPhase("idle");
      done.current(talked);
    } catch (error) {
      setProblem(words(error));
      setPhase("unreported");
    }
  }, []);

  async function start(kind: Kind, speaking: boolean, prepare: () => Promise<string | undefined>) {
    if (call.current) return;
    let over = () => {};
    const ended = new Promise<void>((resolve) => (over = resolve));
    let left = false; // The person ended it.
    let dropped = false; // The page is gone.
    let sound: Sound | undefined;
    const end = () => { left = true; over(); };
    call.current = { end, type: () => {}, drop: () => { dropped = true; end(); } };
    setProblem("");
    setLines([]);
    setSeconds(0);
    setPhase(speaking ? "microphone" : "connecting");

    let id = "";
    let onPiece = (_: string) => {};
    try {
      sound = await openSound(speaking ? (piece) => onPiece(piece) : undefined); // Asked first, so a blocked microphone never uses up a talk.
      if (!left) {
        setPhase("connecting");
        const task = await prepare();
        const first = await ask<Turn & { id: string }>("POST", "sessions", { kind, task });
        id = last.current = first.id;
        const ears = makeEars();
        let now: Phase = "connecting";
        let turn = 0;
        let quiet = 0;
        let failed = 0;
        let interrupted = false;
        let ending = false;
        const go = (next: Phase) => { if (!left) setPhase((now = next)); };
        const listen = () => { ears.reset(); quiet = 0; go("listening"); };

        const hear = (reply: Turn) => {
          turn = reply.turn;
          ending = reply.end;
          setLines((all) => [...all, ...(reply.heard ? [{ speaker: "person" as const, content: reply.heard }] : []), { speaker: "ai", content: reply.say }]);
          const next = () => (ending ? over() : listen());
          if (!reply.audio) return ending ? void setTimeout(over, 2500) : listen();
          ears.reset();
          go("speaking");
          sound!.play(reply.audio, next);
        };
        const send = async (what: { audio?: string; text?: string }) => {
          go("thinking");
          try {
            const reply = await ask<Turn>("POST", `sessions/${id}/turn`, { turn, interrupted, ...what });
            if (left) return;
            failed = 0;
            interrupted = false;
            setProblem("");
            hear(reply);
          } catch (error) {
            if (left) return;
            setProblem(words(error));
            if (++failed === 3 || (error instanceof Refused && error.over)) over();
            else listen();
          }
        };
        call.current.type = (text) => {
          if (ending || (now !== "listening" && now !== "speaking")) return;
          if (now === "speaking") interrupted = true;
          sound!.hush();
          send({ text });
        };
        onPiece = (piece) => {
          if (now === "speaking") {
            // The person talks over the AI, so it stops and listens.
            if (ending || ears.hear(piece, true).type !== "started") return;
            sound!.hush();
            interrupted = true;
            quiet = 0;
            go("listening");
          } else if (now === "listening") {
            const heard = ears.hear(piece);
            if (heard.type === "said") send({ audio: btoa(heard.sound) });
            else if (heard.type !== "quiet") quiet = 0;
            else if (++quiet > SILENCE) send({});
          }
        };
        if (!left) {
          hear({ ...first, heard: null });
          await ended;
        }
      }
    } catch (error) {
      if (!dropped) setProblem(words(error));
    }
    onPiece = () => {};
    sound?.close();
    call.current = null;
    if (dropped) return;
    if (id) await report();
    else setPhase("idle");
  }

  return { phase, problem, lines, seconds, start, report, end: () => call.current?.end(), type: (text: string) => call.current?.type(text) };
}

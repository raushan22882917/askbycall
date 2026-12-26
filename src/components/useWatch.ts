"use client";

import { useEffect, useRef, useState } from "react";
import type { SceneName } from "@/lib/agents/scenes";
import { openSound, type Sound } from "./microphone";
import { ask, words, type Said, type Talked } from "./useAssistantTalk";

type Part = { turn: number; say: string; end: boolean; audio: string | null };
type Next = Part & { heard: string; theirs: string | null };
export type Watching = "idle" | "connecting" | "ai" | "person" | "waiting" | "reporting" | "unreported";

/** A call between our assistant and a second AI. The person only listens. While one line is heard, the server already makes the next one. */
export function useWatch(onDone: (talked: Talked) => void) {
  const [state, setState] = useState<Watching>("idle");
  const [problem, setProblem] = useState("");
  const [lines, setLines] = useState<Said[]>([]);
  const call = useRef<{ stop: () => void; drop: () => void } | null>(null);
  const last = useRef("");

  // Leaving the page ends the sound.
  useEffect(() => () => call.current?.drop(), []);

  async function report() {
    setState("reporting");
    setProblem("");
    try {
      const talked = await ask<Talked>("POST", `sessions/${last.current}/finish`, {});
      setState("idle");
      onDone(talked);
    } catch (error) {
      setProblem(words(error));
      setState("unreported");
    }
  }

  async function start(scene: SceneName) {
    if (call.current) return;
    let over = false, gone = false;
    let sound: Sound | undefined;
    let hurry = () => {};
    const stopped = new Promise<void>((done) => (hurry = done));
    const stop = () => { over = true; sound?.hush(); hurry(); };
    call.current = { stop, drop: () => { gone = true; stop(); sound?.close(); } };
    setProblem("");
    setLines([]);
    setState("connecting");
    last.current = "";

    const say = async (speaker: Said["speaker"], content: string, audio: string | null) => {
      if (over) return;
      setState(speaker);
      setLines((all) => [...all, { speaker, content }]);
      // Without a voice there is still time to read.
      await Promise.race([stopped, new Promise<void>((done) => (audio && sound ? sound.play(audio, done) : void setTimeout(done, 1200 + content.length * 45)))]);
    };
    try {
      sound = await openSound().catch(() => undefined);
      let part: Part = await ask<Part & { id: string }>("POST", "watch", { scene }).then((first) => { last.current = first.id; return first; });
      while (!over) {
        // One more try, because a busy moment should not end the call.
        const { turn } = part;
        const more = () => ask<Next>("POST", `sessions/${last.current}/watch`, { turn });
        const coming = part.end ? null : more().catch((error) => { if (over || gone) throw error; return more(); });
        coming?.catch(() => {});
        await say("ai", part.say, part.audio);
        if (!coming || over) break;
        setState("waiting");
        const next = await Promise.race([stopped, coming]);
        if (!next) break;
        await say("person", next.heard, next.theirs);
        part = next;
      }
    } catch (error) {
      if (!gone) setProblem(words(error));
    }
    sound?.close();
    call.current = null;
    if (gone) return;
    if (last.current) await report();
    else setState("idle");
  }

  return { state, problem, lines, start, report, stop: () => call.current?.stop() };
}

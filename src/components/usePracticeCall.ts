"use client";

import type { ConversationAgent } from "@sarvam/voice-agents-sdk/browser";
import { useCallback, useEffect, useRef, useState } from "react";
import { finishPractice, noteConversation, type Finished, type Started } from "@/app/practice-actions";
import type { Line } from "@/lib/proof";

export type Phase = "idle" | "microphone" | "connecting" | "listening" | "speaking" | "checking" | "unchecked";
const LOUD = 0.01;
const PAUSE = 700; // Shorter gaps than this are pauses inside a sentence.
const LONGEST = 185; // Sarvam ends the call at 3 minutes. This is only a safety net.

class CallProblem extends Error {}

function explain(error: unknown) {
  if (error instanceof CallProblem) return error.message;
  const { name, statusCode } = (error ?? {}) as { name?: string; statusCode?: number };
  if (name === "NotAllowedError") return "The microphone is blocked. Allow it for this site in your browser, then try again.";
  if (name === "NotFoundError") return "No microphone was found. Connect one, then try again.";
  if (name === "NotReadableError") return "Another app is using the microphone. Close it, then try again.";
  if (statusCode === 429) return "All lines are busy. Try again in a minute.";
  if (!navigator.onLine) return "You are offline. Check your internet, then try again.";
  return "The call could not start. Please try again.";
}

/** Speech arrives in growing pieces, so a longer piece replaces the shorter one before it. */
function addLine(lines: Line[], next: Line) {
  const last = lines.at(-1);
  if (last?.role !== next.role) return [...lines, next];
  const bare = (text: string) => text.replace(/[\s।.,?!]+/g, " ").trim();
  if (bare(next.content).startsWith(bare(last.content))) return [...lines.slice(0, -1), next];
  if (bare(last.content).startsWith(bare(next.content))) return lines;
  return [...lines.slice(0, -1), { ...next, content: `${last.content} ${next.content}` }];
}

export function usePracticeCall(onFinish: (finished: Finished) => void) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [problem, setProblem] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [seconds, setSeconds] = useState(0);
  const agent = useRef<ConversationAgent | null>(null);
  const callId = useRef("");
  const attempt = useRef(0);
  const lastLoud = useRef(0);
  const finish = useRef(onFinish);
  useEffect(() => {
    finish.current = onFinish;
  });

  const talking = phase === "listening" || phase === "speaking";
  useEffect(() => {
    if (!talking) return;
    const began = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      setSeconds(Math.floor((now - began) / 1000));
      // Sarvam sends silence after each sentence, so its own "speaking" state never ends. The loudness is the truth.
      setPhase((was) => (was === "listening" || was === "speaking" ? (now - lastLoud.current < PAUSE ? "speaking" : "listening") : was));
      if (now - began >= LONGEST * 1000) agent.current?.stop().catch(() => {});
    }, 200);
    return () => clearInterval(timer);
  }, [talking]);

  // Leaving the page hangs up.
  useEffect(() => () => {
    attempt.current++;
    agent.current?.stop().catch(() => {});
  }, []);

  const check = useCallback(async () => {
    setPhase("checking");
    setProblem("");
    try {
      const outcome = await finishPractice(callId.current);
      if ("result" in outcome) {
        setPhase("idle");
        return finish.current(outcome);
      }
      setProblem(outcome.problem);
    } catch {
      setProblem("The result could not be loaded. Check your internet, then try again.");
    }
    setPhase("unchecked");
  }, []);

  async function begin(getCall: () => Promise<Started | null>) {
    const mine = ++attempt.current;
    const stale = () => mine !== attempt.current;
    setProblem("");
    setLines([]);
    setSeconds(0);
    setPhase("microphone");
    let microphone: MediaStream | undefined;
    let current: ConversationAgent | undefined;
    let connected = false;
    callId.current = "";
    try {
      if (!navigator.mediaDevices) throw new CallProblem("This browser cannot use the microphone here. Open the site with https.");
      // Asked first, so a blocked microphone never uses up a call.
      microphone = await navigator.mediaDevices.getUserMedia({ audio: true });
      const [{ ConversationAgent, BrowserAudioInterface, InteractionType }, call] = await Promise.all([import("@sarvam/voice-agents-sdk/browser"), getCall()]);
      if (stale()) return;
      if (!call) return setPhase("idle");
      callId.current = call.call;
      setPhase("connecting");
      let ready = () => {};
      const connection = new Promise<void>((resolve) => (ready = resolve));
      current = new ConversationAgent({
        apiKey: "", // The key stays on our server.
        baseUrl: `/api/practice/${call.call}/`,
        platform: "browser",
        audioInterface: new BrowserAudioInterface(),
        config: {
          org_id: "o", workspace_id: "w", app_id: "a", // Our server fills in the real ones.
          user_identifier_type: "custom",
          user_identifier: call.call,
          interaction_type: InteractionType.CALL,
          input_sample_rate: 16000,
          output_sample_rate: 16000,
          agent_variables: call.variables,
        },
        stateCallback: (state) => {
          if (stale()) return;
          if (state === "connected") {
            connected = true;
            const conversation = current?.getInteractionId();
            if (conversation) noteConversation(call.call, conversation).catch(() => {});
            setPhase("listening");
            ready();
          }
        },
        audioLevelCallback: ({ direction, rms }) => {
          if (direction === "output" && rms > LOUD) lastLoud.current = Date.now();
        },
        transcriptCallback: async ({ role, content }) => {
          if (!stale() && content) setLines((all) => addLine(all, { role: role === "user" ? "user" : "assistant", content }));
        },
        // Sent when the AI hangs up. stop() also calls this, and stopping twice is harmless.
        endCallback: async () => {
          const ended = agent.current;
          if (!ended) return;
          // Let the goodbye finish.
          for (let waited = 0; waited < 4000 && Date.now() - lastLoud.current < PAUSE; waited += 100) await new Promise((done) => setTimeout(done, 100));
          agent.current = null;
          await ended.stop();
        },
      });
      agent.current = current;
      await current.start();
      const over = current.waitForDisconnect();
      let timer: ReturnType<typeof setTimeout> | undefined;
      const won = await Promise.race([
        connection.then(() => "connected"),
        over.then(() => "closed"),
        new Promise<string>((resolve) => (timer = setTimeout(resolve, 15_000, "slow"))),
      ]);
      clearTimeout(timer);
      if (won !== "connected") throw new CallProblem("The call did not connect. Check your internet, then try again.");
      microphone.getTracks().forEach((track) => track.stop());
      await over;
      agent.current = null;
      await current.stop().catch(() => {});
      if (!stale()) await check();
    } catch (error) {
      agent.current = null;
      await current?.stop().catch(() => {});
      if (callId.current && !connected) finishPractice(callId.current).catch(() => {}); // Frees the line.
      if (stale()) return;
      setProblem(explain(error));
      setPhase("idle");
    } finally {
      microphone?.getTracks().forEach((track) => track.stop());
    }
  }

  const end = () => {
    const current = agent.current;
    agent.current = null;
    current?.stop().catch(() => {});
  };

  return { phase, problem, lines, seconds, begin, end, check };
}

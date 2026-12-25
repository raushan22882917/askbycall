import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { requestRecordingPermissionsAsync } from "expo-audio";
import Voice from "@modules/voice";
import { explain, finishPractice, noteConversation, Problem, startPractice, voiceAddress, type Card, type Result } from "./api";
import { addLine, type Line } from "./lines";
import { keepOnly, recordingFor } from "./recordings";

export type Phase = "idle" | "connecting" | "listening" | "speaking" | "checking" | "unchecked";
export const BARS = 40;
const LONGEST = 185; // Sarvam ends the call at 3 minutes. This is only a safety net.
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const message = (type: string, more: object) => JSON.stringify({ type, origin: "client", timestamp: Date.now() / 1000, ...more });

/** Talks to Sarvam until either side ends the call. Returns true if it ever connected. */
async function talk(address: string, practice: string, variables: object, recording: string, hangUp: { now: () => void }, on: {
  connected: () => void; said: (line: Line) => void; sound: (level: number, ai: boolean) => void;
}) {
  const url = `${address}${address.includes("?") ? "&" : "?"}user_identifier=${practice}&user_identifier_type=custom&interaction_type=call`;
  const socket = new WebSocket(url);
  let over = () => {};
  const ended = new Promise<void>((done) => (over = done));
  let endedByPerson = false;
  let early: string[] | null = []; // The AI's first words, kept until the speaker is on.
  hangUp.now = () => {
    endedByPerson = true;
    over();
  };

  const connected = new Promise<boolean>((done) => {
    socket.onopen = () => socket.send(message("client.action.interaction_start", { agent_variables: variables }));
    socket.onclose = socket.onerror = () => {
      done(false);
      over();
    };
    socket.onmessage = ({ data }) => {
      const event = JSON.parse(data);
      switch (event.type) {
        case "server.system.ping":
          return socket.send(message("client.system.pong", { event_id: event.event_id }));
        case "server.action.interaction_connected":
          // Sent only after Sarvam hears the microphone, so the call must not wait for it.
          return void noteConversation(practice, event.interaction_id).catch(() => {});
        case "server.action.interaction_end":
          return over();
        case "server.media.audio_chunk":
          if (!event.audio_base64) return;
          done(true);
          return early ? void early.push(event.audio_base64) : Voice.play(event.audio_base64);
        case "server.event.user_interrupt":
          return Voice.interrupt(); // The person started talking, so the AI stops.
        case "server.event.transcription":
          if (event.content?.trim()) on.said({ role: event.role === "user" ? "user" : "assistant", content: event.content.trim() });
      }
    };
  });
  const listeners = [
    Voice.addListener("onSound", ({ audio, level, ai }) => {
      if (socket.readyState === WebSocket.OPEN) socket.send(message("client.media.audio_chunk", { audio_base64: audio, format: "audio/wav", sample_rate: 16000 }));
      on.sound(level, ai);
    }),
    Voice.addListener("onInterrupted", () => hangUp.now()),
  ];
  try {
    const ready = await Promise.race([connected, ended.then(() => false), wait(15_000).then(() => false)]);
    if (endedByPerson) return false;
    if (!ready) throw new Problem("The call did not connect. Check your internet, then try again.");
    try {
      await Voice.start(recording);
    } catch {
      throw new Problem("The microphone could not start. Close other apps that use it, then try again.");
    }
    early.forEach((piece) => Voice.play(piece));
    early = null;
    on.connected();
    await Promise.race([ended, wait(LONGEST * 1000)]);
    // When the AI hangs up, let its goodbye finish.
    for (let i = 0; i < 40 && !endedByPerson && Voice.isPlaying(); i++) await wait(100);
    return true;
  } finally {
    listeners.forEach((listener) => listener.remove());
    socket.close();
    await Voice.stop().catch(() => {});
  }
}

export function useVoiceCall(task: string, onFinish: (practice: string, result: Result, lines: Line[]) => void) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [problem, setProblem] = useState<Problem | null>(null);
  const [needsPermission, setNeedsPermission] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [seconds, setSeconds] = useState(0);
  const [levels, setLevels] = useState<number[]>([]);
  const hangUp = useRef({ now: () => {} });
  const practice = useRef("");
  const busy = useRef(false);

  const live = phase === "connecting" || phase === "listening" || phase === "speaking";
  const end = useCallback(() => hangUp.current.now(), []);

  // The microphone must not stay on when the app is not on screen, or the page is closed.
  useEffect(() => {
    const watcher = AppState.addEventListener("change", (state) => state === "background" && end());
    return () => {
      watcher.remove();
      end();
    };
  }, [end]);

  const check = useCallback(async () => {
    setPhase("checking");
    setProblem(null);
    try {
      const { result, lines } = await finishPractice(practice.current);
      onFinish(practice.current, result, lines);
      setPhase("idle");
    } catch (error) {
      setProblem(explain(error));
      setPhase("unchecked");
    }
  }, [onFinish]);

  async function start(card: Card) {
    if (busy.current) return;
    busy.current = true;
    setProblem(null);
    setNeedsPermission(false);
    setLines([]);
    setSeconds(0);
    setLevels([]);
    practice.current = "";
    let connected = false;
    let left = false;
    hangUp.current.now = () => (left = true);
    try {
      // Asked first, so a blocked microphone never uses up a call.
      if (!(await requestRecordingPermissionsAsync()).granted) {
        setNeedsPermission(true);
        throw new Problem("AskByCall needs the microphone to hear you. Allow it in the phone’s settings, then try again.");
      }
      setPhase("connecting");
      const { call, variables } = await startPractice(task, card);
      practice.current = call;
      const address = await voiceAddress(call);
      if (!left) {
        let began = 0;
        let shown = 0;
        connected = await talk(address, call, variables, recordingFor(task, call).uri, hangUp.current, {
          connected: () => {
            began = Date.now();
            setPhase("listening");
          },
          said: (line) => setLines((all) => addLine(all, line)),
          sound: (level, ai) => {
            // Ten times a second is enough for the eye.
            if (Date.now() - shown < 100) return;
            shown = Date.now();
            setSeconds(began ? Math.floor((shown - began) / 1000) : 0);
            setPhase((was) => (was === "listening" || was === "speaking" ? (ai ? "speaking" : "listening") : was));
            setLevels((all) => [...all.slice(1 - BARS), level]);
          },
        });
      }
    } catch (error) {
      setProblem(explain(error));
    }
    busy.current = false;
    hangUp.current.now = () => {};
    if (connected) {
      keepOnly(task, practice.current);
      return check();
    }
    setPhase("idle");
    if (practice.current) finishPractice(practice.current).catch(() => {}); // Frees the line.
  }

  return { phase, live, problem, needsPermission, lines, seconds, levels, start, end, check };
}

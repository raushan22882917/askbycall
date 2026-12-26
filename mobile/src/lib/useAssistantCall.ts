import { File, Paths } from "expo-file-system";
import { useCallback, useEffect, useRef, useState } from "react";
import Voice from "@modules/voice";
import { explain, Problem } from "./api";
import { WIRES, type Kind, type Turn } from "./assistant";
import { makeEars } from "./ears";
import type { Line } from "./lines";
import { allowMicrophone, onLeave } from "./microphone";
import { BARS } from "./useVoiceCall";

export type Phase = "idle" | "connecting" | "listening" | "thinking" | "speaking" | "reporting";
const SILENCE = 9 / 0.04; // After 9 quiet seconds the AI asks if you are there.

// The sound module always writes a file. For the assistants nobody agreed to a recording, so it is thrown away.
const scratch = () => new File(Paths.cache, "assistant.wav");
export async function openVoice() {
  if (!(await allowMicrophone())) throw new Problem("AskByCall needs the microphone to hear you. Allow it in the phone’s settings, then try again.", { microphone: "blocked" });
  try {
    await Voice.start(scratch().uri);
  } catch {
    throw new Problem("The microphone could not start. Close other apps that use it, then try again.");
  }
}
export async function closeVoice() {
  await Voice.stop().catch(() => {});
  if (scratch().exists) scratch().delete();
}

/** One talk with an assistant: it listens until you stop, sends that to our server, and plays the answer. */
export function useAssistantCall(onDone: (id: string) => void) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [problem, setProblem] = useState<Problem | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [seconds, setSeconds] = useState(0);
  const [levels, setLevels] = useState<number[]>([]);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const silent = useRef(false); // The same as `muted`, for the sound that arrives all the time.
  const call = useRef<{ end: () => void; type: (text: string) => void } | null>(null);

  const end = useCallback(() => call.current?.end(), []);
  const type = useCallback((text: string) => call.current?.type(text), []);

  const mute = useCallback(() => {
    silent.current = !silent.current;
    setMuted(silent.current);
  }, []);
  const loud = useCallback(() => setSpeaker(Voice.setSpeaker(!Voice.isSpeaker())), []);

  // The microphone must not stay on when the app is not on screen, or the page is closed.
  useEffect(() => {
    const watcher = onLeave(end);
    return () => {
      watcher.remove();
      end();
    };
  }, [end]);

  /** "back" is the AI telling the result of a finished call. `item` is the task, or that result. */
  async function start(kind: Kind | "back", item?: string) {
    if (call.current) return;
    let over = () => {};
    const ended = new Promise<void>((done) => (over = done));
    let left = false;
    call.current = { end: () => { left = true; over(); }, type: () => {} };
    setProblem(null);
    setLines([]);
    setSeconds(0);
    setLevels([]);
    silent.current = false;
    setMuted(false);
    setPhase("connecting");

    let id = "";
    const stops: { remove: () => void }[] = [];
    try {
      await openVoice(); // Asked first, so a blocked microphone never uses up a call.
      setSpeaker(Voice.isSpeaker());
      const first = await (kind === "back" ? WIRES.back.start(item!) : WIRES.call.start(kind, item));
      id = first.id;
      const ears = makeEars();
      const began = Date.now();
      let now: Phase = "connecting";
      let turn = first.turn;
      let quiet = 0;
      let shown = 0;
      let failed = 0;
      let interrupted = false;
      let ending = false;
      let speakingUntil = 0;
      const go = (next: Phase) => setPhase((now = next));

      const answer = (reply: Turn) => {
        turn = reply.turn;
        ending = reply.end;
        setLines((all) => [...all, ...(reply.heard ? [{ role: "user" as const, content: reply.heard }] : []), { role: "assistant", content: reply.say }]);
        ears.reset();
        quiet = 0;
        if (reply.audio && !left) {
          Voice.play(reply.audio);
          speakingUntil = Date.now() + 300; // The player needs a moment to take the sound.
          go("speaking");
        } else if (ending) over();
        else go("listening");
      };
      const send = async (what: { audio?: string; text?: string }) => {
        go("thinking");
        try {
          const reply = await WIRES[kind === "back" ? "back" : "call"].turn(id, { turn, interrupted, ...what });
          if (left) return;
          failed = 0;
          interrupted = false;
          setProblem(null);
          answer(reply);
        } catch (error) {
          if (left) return;
          setProblem(explain(error));
          ears.reset();
          quiet = 0;
          if (++failed === 3 || explain(error).loggedOut) over();
          else go("listening");
        }
      };

      call.current.type = (text) => {
        if (now !== "listening" && now !== "speaking") return;
        if (ending) return;
        if (now === "speaking") interrupted = true;
        Voice.interrupt();
        send({ text });
      };
      stops.push(
        Voice.addListener("onInterrupted", () => { left = true; over(); }),
        Voice.addListener("onSound", ({ audio, level }) => {
          if (Date.now() - shown >= 100) { // Ten times a second is enough for the eye.
            shown = Date.now();
            setSeconds(Math.floor((shown - began) / 1000));
            setLevels((all) => [...all.slice(1 - BARS), level]);
          }
          if (now === "speaking") {
            if (Date.now() > speakingUntil && !Voice.isPlaying()) {
              if (ending) return over();
              ears.reset();
              quiet = 0;
              return go("listening");
            }
            // The person talks over the AI, so it stops and listens.
            if (!ending && !silent.current && ears.hear(atob(audio), true).type === "started") {
              Voice.interrupt();
              interrupted = true;
              quiet = 0;
              go("listening");
            }
          } else if (now === "listening" && silent.current) {
            // Nothing is heard or sent, and the AI does not ask if you are there.
            ears.reset();
            quiet = 0;
          } else if (now === "listening") {
            const heard = ears.hear(atob(audio));
            if (heard.type === "said") send({ audio: btoa(heard.sound) });
            else if (heard.type !== "quiet") quiet = 0;
            else if (++quiet > SILENCE) send({});
          }
        }),
      );
      if (!left) {
        answer(first);
        await ended;
      }
    } catch (error) {
      setProblem(explain(error));
    }
    stops.forEach((stop) => stop.remove());
    await closeVoice();
    if (id) {
      setPhase("reporting");
      // If this fails, the call's own page offers to try again.
      await WIRES[kind === "back" ? "back" : "call"].finish(id).catch(() => {});
    }
    call.current = null;
    setPhase("idle");
    if (id) onDone(id);
  }

  return { phase, live: phase !== "idle" && phase !== "reporting", problem, lines, seconds, levels, muted, speaker, mute, loud, start, end, type };
}

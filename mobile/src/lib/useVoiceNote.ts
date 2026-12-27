import { useCallback, useEffect, useRef, useState } from "react";
import Voice from "@modules/voice";
import { explain, Problem } from "./api";
import { sendVoiceNote } from "./assistant";
import { makeEars, THINKING } from "./ears";
import { onLeave } from "./microphone";
import { closeVoice, openVoice } from "./useAssistantCall";

const PATIENCE = 8 / 0.04;

/** Listens to one spoken request and gives back its words. It stops by itself when the person stops. `finish` keeps what was said, `cancel` throws it away. */
export function useVoiceNote(onWords: (words: string) => void, /** How long a pause may be, in pieces of sound. */ pause = THINKING) {
  const [state, setState] = useState<"idle" | "listening" | "writing">("idle");
  const [problem, setProblem] = useState<Problem | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const ears = useRef<ReturnType<typeof makeEars> | null>(null);
  const cancel = useCallback(() => stop.current?.(), []);
  const done = useRef<(sound: string) => void>(() => {});
  const finish = useCallback(() => done.current(ears.current?.finish() ?? ""), []);

  useEffect(() => {
    const watcher = onLeave(cancel);
    return () => {
      watcher.remove();
      cancel();
    };
  }, [cancel]);

  async function listen() {
    if (stop.current) return;
    const sound = new Promise<string>((ready) => (done.current = ready));
    ears.current = makeEars(pause);
    stop.current = () => done.current("");
    setProblem(null);
    setState("listening");
    let listener: { remove: () => void } | undefined;
    try {
      await openVoice();
      let quiet = 0;
      listener = Voice.addListener("onSound", ({ audio }) => {
        const heard = ears.current!.hear(atob(audio));
        if (heard.type === "said") done.current(heard.sound);
        quiet = heard.type === "quiet" ? quiet + 1 : 0;
        if (quiet > PATIENCE) done.current("");
      });
      const said = await sound;
      listener.remove();
      await closeVoice();
      if (said) {
        setState("writing");
        onWords(await sendVoiceNote(btoa(said)));
      }
    } catch (error) {
      listener?.remove();
      await closeVoice();
      setProblem(explain(error));
    }
    stop.current = null;
    setState("idle");
  }
  return { state, problem, listen, finish, cancel };
}

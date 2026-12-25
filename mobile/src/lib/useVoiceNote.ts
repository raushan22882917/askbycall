import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import Voice from "@modules/voice";
import { explain, Problem } from "./api";
import { sendVoiceNote } from "./assistant";
import { makeEars } from "./ears";
import { closeVoice, openVoice } from "./useAssistantCall";

const PATIENCE = 8 / 0.04;

/** Listens to one spoken request and gives back its words. It stops by itself when the person stops. */
export function useVoiceNote(onWords: (words: string) => void) {
  const [state, setState] = useState<"idle" | "listening" | "writing">("idle");
  const [problem, setProblem] = useState<Problem | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const cancel = useCallback(() => stop.current?.(), []);

  useEffect(() => {
    const watcher = AppState.addEventListener("change", (now) => now === "background" && cancel());
    return () => {
      watcher.remove();
      cancel();
    };
  }, [cancel]);

  async function listen() {
    if (stop.current) return;
    let done = (_: string) => {};
    const sound = new Promise<string>((finish) => (done = finish));
    stop.current = () => done("");
    setProblem(null);
    setState("listening");
    let listener: { remove: () => void } | undefined;
    try {
      await openVoice();
      const ears = makeEars();
      let quiet = 0;
      listener = Voice.addListener("onSound", ({ audio }) => {
        const heard = ears.hear(atob(audio));
        if (heard.type === "said") done(heard.sound);
        quiet = heard.type === "quiet" ? quiet + 1 : 0;
        if (quiet > PATIENCE) done("");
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
  return { state, problem, listen, cancel };
}

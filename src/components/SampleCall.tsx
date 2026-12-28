"use client";

import { Pause, Play } from "lucide-react";
import { useRef, useState } from "react";

const SOUND = new URL("../app/sounds/sample-call.mp3", import.meta.url).href;

/** Plays a short example call. The sound is loaded only when someone taps the button. */
export function SampleCall() {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const Sign = playing ? Pause : Play;
  const press = () => {
    const sound = audio.current;
    if (!sound) return;
    if (sound.paused) sound.play().catch(() => setPlaying(false));
    else sound.pause();
  };
  return (
    <>
      <button type="button" className="pill soft" onClick={press}><Sign size={18} strokeWidth={2} aria-hidden />{playing ? "Pause the call" : "Hear a sample call"}</button>
      <audio ref={audio} src={SOUND} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
    </>
  );
}

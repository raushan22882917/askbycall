"use client";

import { useEffect, useRef, useState } from "react";
import type { CallScene } from "./call-scene";

// Each scene is loaded only when its place on the page is near.
const SCENES = {
  desk: () => import("./call-scene").then(({ createCallScene, LENGTH }) => ({ make: createCallScene, length: LENGTH })),
  app: () => import("./app-scene").then(({ createAppScene, LENGTH }) => ({ make: createAppScene, length: LENGTH })),
};

/** Shows a 3D scene over a flat picture of the same thing. Without WebGL, or with reduced motion, the picture stays. */
export function CallStage({ scene: name, children }: { scene: keyof typeof SCENES; children: React.ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const control = useRef<() => void>(undefined);
  const [mode, setMode] = useState<"slip" | "playing" | "finished">("slip");

  useEffect(() => {
    const target = canvas.current;
    if (!target || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let gone = false;
    let scene: CallScene | undefined;
    let length = 0;
    let time = 0;
    let last = 0;
    let frame = 0;
    let visible = false;
    const pointer = { x: 0, y: 0 };

    const tick = (stamp: number) => {
      frame = 0;
      if (!scene || !visible) return;
      const playing = time < length;
      // After a pause the clock continues from where it stopped.
      if (playing) time = Math.min(length, time + Math.min(0.05, last ? (stamp - last) / 1000 : 0));
      last = stamp;
      const moving = scene.look(pointer.x, pointer.y);
      if (playing || moving) scene.seek(time);
      if (playing && time >= length) setMode("finished");
      if (time < length || moving) frame = requestAnimationFrame(tick);
      else last = 0;
    };
    const wake = () => {
      if (!frame && scene && visible) {
        last = 0;
        frame = requestAnimationFrame(tick);
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointer.x = (event.clientX / innerWidth) * 2 - 1;
      pointer.y = (event.clientY / innerHeight) * 2 - 1;
      wake();
    };
    const onLost = (event: Event) => {
      event.preventDefault();
      visible = false;
      setMode("slip");
    };
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    }, { threshold: 0.35 });
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      void load();
    }, { rootMargin: "600px" });
    const sizer = new ResizeObserver(() => scene?.resize());

    const load = async () => {
      try {
        const { make, length: full } = await SCENES[name]();
        const made = await make(target);
        if (gone) return made.dispose();
        scene = made;
        length = full;
        control.current = () => {
          const replay = time >= length;
          time = replay ? 0 : length;
          scene?.seek(time);
          setMode(replay ? "playing" : "finished");
          wake();
        };
        setMode("playing");
        watcher.observe(target);
        sizer.observe(target);
        addEventListener("pointermove", onPointer, { passive: true });
        target.addEventListener("webglcontextlost", onLost);
      } catch {
        // No WebGL here. The flat picture already shows the same example.
      }
    };
    near.observe(target);

    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      near.disconnect();
      watcher.disconnect();
      sizer.disconnect();
      removeEventListener("pointermove", onPointer);
      target.removeEventListener("webglcontextlost", onLost);
      scene?.dispose();
    };
  }, [name]);

  return (
    <>
      <div className="stage" data-mode={mode}>
        {children}
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      {mode !== "slip" && (
        <button type="button" className="textbutton replay" onClick={() => control.current?.()}>
          {mode === "playing" ? "Skip animation" : "Play again"}
        </button>
      )}
    </>
  );
}

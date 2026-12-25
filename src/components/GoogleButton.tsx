"use client";

import Script from "next/script";
import { useCallback, useEffect, useRef, useState } from "react";

type Google = {
  accounts: { id: {
    initialize: (options: { client_id: string; callback: (answer: { credential?: string }) => void }) => void;
    renderButton: (box: HTMLElement, options: Record<string, string | number>) => void;
  } };
};

/** Google's own button. It hands back a signed proof, the same kind the Android app gets, and our server checks it. */
export function GoogleButton({ clientId, onProof }: { clientId: string; onProof: (proof: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const send = useRef(onProof);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    send.current = onProof;
  });

  const draw = useCallback(() => {
    const google = (window as { google?: Google }).google;
    if (!google || !box.current) return;
    google.accounts.id.initialize({ client_id: clientId, callback: ({ credential }) => credential && send.current(credential) });
    google.accounts.id.renderButton(box.current, {
      type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "rectangular", logo_alignment: "center", locale: "en",
      width: Math.min(400, Math.max(200, box.current.clientWidth)),
    });
  }, [clientId]);

  return (
    <>
      <Script src="https://accounts.google.com/gsi/client" onReady={draw} onError={() => setFailed(true)} />
      <div ref={box} className="google" />
      {failed && <p className="notice" role="alert">Google login did not load. Please check your internet, or use your email.</p>}
    </>
  );
}

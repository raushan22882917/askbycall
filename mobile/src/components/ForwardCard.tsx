import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { getReceptionist, type MyLine } from "@/lib/assistant";
import { useSession } from "@/lib/session";
import SimCalls from "../../modules/simcalls";
import { useForward } from "./ForwardSwitch";

/** Call forwarding on Home, for the header and the card. Null until the server has answered. */
export function useHomeForward() {
  const { me } = useSession();
  const ready = me?.set_up !== false; // Home is already open behind the first setup.
  const [line, setLine] = useState<MyLine | null>(null);
  const forward = useForward(line, setLine);
  const refresh = useRef(forward.refresh);
  useEffect(() => { refresh.current = forward.refresh; });
  // Read again each time Home is opened, because the number or the forwarding may have changed on another page.
  useFocusEffect(useCallback(() => {
    if (!ready) return;
    refresh.current();
    getReceptionist().then((found) => setLine(found.line)).catch(() => {});
  }, [ready]));
  return SimCalls && line ? forward : null;
}

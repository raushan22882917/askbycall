import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { getReceptionist, type MyLine } from "@/lib/assistant";
import { useSession } from "@/lib/session";
import SimCalls from "../../modules/simcalls";
import { ForwardSwitch } from "./ForwardSwitch";

/** Call forwarding on Home. */
export function ForwardCard() {
  const { me } = useSession();
  const ready = me?.set_up !== false; // Home is already open behind the first setup.
  const [visit, setVisit] = useState(0);
  const [line, setLine] = useState<MyLine | null>(null);
  // Read again each time Home is opened, because the number or the forwarding may have changed on another page.
  useFocusEffect(useCallback(() => {
    if (!ready) return;
    setVisit((now) => now + 1);
    getReceptionist().then((found) => setLine(found.line)).catch(() => {});
  }, [ready]));
  return SimCalls && line ? <ForwardSwitch key={visit} line={line} onLine={setLine} /> : null;
}

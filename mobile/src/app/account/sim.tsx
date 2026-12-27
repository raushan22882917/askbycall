import { router } from "expo-router";
import { useState } from "react";
import { Flow } from "@/components/Flow";
import { Forward } from "@/components/Intro";
import { SimPicker } from "@/components/SimPicker";
import { About } from "@/components/Tiles";
import { Notice } from "@/components/ui";
import { explain, saveSim } from "@/lib/api";
import { useSession } from "@/lib/session";
import { tenDigits } from "@/lib/digits";
import { findSims, type SimChoice } from "@/lib/sim";
import SimCalls from "../../../modules/simcalls";

export default function MySim() {
  const { me, setMe } = useSession();
  const [choice, setChoice] = useState<SimChoice | null>(() => (me?.sim ? { id: SimCalls?.chosenSim() ?? "", name: me.sim.name, phone: tenDigits(me.sim.phone) ?? "" } : null));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  async function save() {
    if (!me || !choice) return;
    if (!tenDigits(choice.phone)) return setError("Enter a 10 digit mobile number.");
    if ((await findSims(false).catch(() => null))?.length && !choice.id) return setError("Tap your SIM above first.");
    setBusy(true);
    try {
      const { sim } = await saveSim(choice);
      SimCalls?.setChosenSim(choice.id);
      setMe({ ...me, sim });
      setNote("Saved.");
    } catch (problem) {
      setNote(explain(problem).message);
    }
    setBusy(false);
  }
  return (
    <Flow title="My SIM" side={<About title="My SIM" text="Pick the number that people call you on. If you change it while your AI answers your calls, open My Calls and switch it off and on again." />} onBack={() => (router.canGoBack() ? router.back() : router.replace("/profile"))}
      foot={<><Notice text={note} /><Forward text={busy ? "Please wait" : "Save"} arrow={false} disabled={busy || !choice} onPress={() => void save()} /></>}>
      <SimPicker value={choice} error={error} onChange={(next) => { setChoice(next); setNote(""); setError(""); }} />
    </Flow>
  );
}

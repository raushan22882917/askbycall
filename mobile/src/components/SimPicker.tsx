import { useEffect, useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { tenDigits } from "@/lib/digits";
import { findSims, type SimChoice } from "@/lib/sim";
import type { Sim } from "../../modules/simcalls";
import { box } from "./Flow";
import { Icon } from "./Icon";
import { Press } from "./Motion";
import { Button, colors, Field, Notice, Quiet, T, Waiting } from "./ui";

const spaced = (digits: string) => `${digits.slice(0, 5)} ${digits.slice(5)}`;

/** One SIM, drawn like the card itself with its gold contacts and cut corner. */
function Card({ sim, on, onPress, white }: { sim: Sim; on: boolean; white?: boolean; onPress: () => void }) {
  const number = tenDigits(sim.number), ink = on ? colors.white : colors.text;
  return (
    <Press accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`SIM ${sim.slot}, ${sim.carrier || "unknown company"}${number ? `, ${number}` : ""}`} onPress={onPress}
      style={[look.sim, white && look.white, on && { backgroundColor: colors.primary }]}>
      <View style={[look.cut, white && { backgroundColor: "#c3dcfb" }]} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 30 }}>
        <View style={look.chip}><View style={look.across} /><View style={look.down} /></View>
        {on && <Icon name="tick" size={22} color={colors.white} />}
      </View>
      <View>
        <T size="strong" color={ink}>{`SIM ${sim.slot}`}</T>
        <T numberOfLines={1} color={ink}>{sim.carrier || "Unknown company"}</T>
        <T size="small" color={on ? colors.white : colors.text2}>{number ? spaced(number) : "Number not on this SIM"}</T>
      </View>
    </Press>
  );
}

/** Shows the SIMs in the phone. A SIM often does not know its own number, so the person can type it. */
export function SimPicker({ value, onChange, error, centered }: { centered?: boolean; value: SimChoice | null; onChange: (choice: SimChoice) => void; error?: string }) {
  const [sims, setSims] = useState<Sim[] | null>(null);
  const [state, setState] = useState<"looking" | "ask" | "refused" | "shown">("looking");
  const choose = (sim: Sim) => onChange({ id: sim.id, name: [`SIM ${sim.slot}`, sim.carrier].filter(Boolean).join(", "), phone: tenDigits(sim.number) ?? (value?.id === sim.id ? value.phone : "") });

  const show = (found: Sim[] | null, asked: boolean) => { setSims(found); setState(found ? "shown" : asked ? "refused" : "ask"); };
  useEffect(() => {
    findSims(false).catch(() => null).then((found) => show(found, false));
  }, []);
  async function ask() {
    const found = await findSims(true).catch(() => null);
    show(found, true);
    if (found?.length === 1) choose(found[0]);
  }

  if (state === "looking") return <Waiting />;
  // A saved number is shown too when its SIM is not in this phone.
  const typing = !!value || state === "refused" || (state === "shown" && !sims?.length);
  return (
    <View style={{ gap: 16 }}>
      {state === "ask" && (
        <View style={[box.card, { gap: 14 }]}>
          <T>Android asks for the Phone permission to show your SIMs. The app never calls anyone by itself.</T>
          <Button text="Show my SIMs" onPress={() => void ask()} />
        </View>
      )}
      {state === "refused" && <View style={{ gap: 4 }}><Notice text="Your SIMs cannot be shown without the Phone permission. You can type your number instead." /><Quiet text="Open settings" onPress={() => void Linking.openSettings()} /></View>}
      {state === "shown" && !sims?.length && <Notice text="No SIM was found in this phone. You can type your number instead." />}
      {!!sims?.length && <View accessibilityRole="radiogroup" style={{ flexDirection: "row", gap: 12, justifyContent: centered ? "center" : undefined }}>{sims.map((sim) => <Card key={sim.id} white={centered} sim={sim} on={value?.id === sim.id} onPress={() => choose(sim)} />)}</View>}
      {typing && (
        <Field label="Your mobile number" hint="Your account only. Callers and the AI do not see it." error={error} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" maxLength={16}
          before={<T color={colors.text2} style={{ paddingLeft: 16 }}>+91</T>} value={value?.phone ?? ""} onChangeText={(phone) => onChange({ id: value?.id ?? "", name: value?.name ?? "", phone })} />
      )}
    </View>
  );
}

const look = StyleSheet.create({
  sim: { flex: 1, maxWidth: 220, minHeight: 148, justifyContent: "space-between", gap: 14, padding: 16, borderRadius: 18, overflow: "hidden", backgroundColor: "#dceafe" },
  white: { backgroundColor: colors.white, boxShadow: "0 6px 20px rgba(41, 100, 200, 0.12)" },
  cut: { position: "absolute", top: -24, right: -24, width: 48, height: 48, transform: [{ rotate: "45deg" }], backgroundColor: colors.bg },
  chip: { width: 38, height: 28, borderRadius: 7, borderWidth: 1, borderColor: "#a87b16", backgroundColor: "#f0c65a" },
  across: { position: "absolute", left: 0, right: 0, top: 12, height: 1, backgroundColor: "#a87b16" },
  down: { position: "absolute", top: 0, bottom: 0, left: 17, width: 1, backgroundColor: "#a87b16" },
});

import { useState } from "react";
import { Alert, PermissionsAndroid, View } from "react-native";
import { explain } from "@/lib/api";
import { forwardingCodes } from "@/lib/forwarding";
import { letItTell } from "@/lib/watch";
import SimCalls, { type Sim } from "../../modules/simcalls";
import { Choice } from "./Assistant";
import { box } from "./Flow";
import { Icon, type IconName } from "./Icon";
import { Forward } from "./Intro";
import { Button, colors, Notice, Quiet, T } from "./ui";

const WHEN: [IconName, string][] = [["minus", "You decline the call"], ["missed", "You do not answer"]];
const PHONE = [PermissionsAndroid.PERMISSIONS.CALL_PHONE, PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE];

/** What the person told us after switching it on. Android has no way to ask the phone company. */
export const isConnected = () => !!SimCalls?.isForwarded();

/** Sends the calls that the person does not take to the AI. The number behind it is the same for everyone, so it is not shown. */
export function ConnectCalls({ number, shared, onChange }: { number: string; shared: boolean; onChange?: (connected: boolean) => void }) {
  const [connected, setConnected] = useState(isConnected);
  const [sims, setSims] = useState<Sim[]>([]);
  const [sim, setSim] = useState("");
  const [asking, setAsking] = useState(false); // The phone has shown its answer, and only the person can see it.
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const codes = forwardingCodes(number);

  function keep(yes: boolean) {
    SimCalls?.setForwarded(yes);
    setConnected(yes);
    setAsking(false);
    onChange?.(yes);
  }

  async function run(what: "on" | "off") {
    if (!SimCalls || !codes) return setNote("This phone cannot be connected yet.");
    setBusy(true);
    setNote("");
    try {
      const missing = what === "on" && shared ? await letItTell() : "";
      if (missing) return setNote(missing);
      const answers = await PermissionsAndroid.requestMultiple(PHONE);
      if (PHONE.some((name) => answers[name] !== "granted")) return setNote("Allow Phone for AskByCall. It is used only to switch forwarding on and off. If Android does not ask again, open your phone’s settings.");
      const found = SimCalls.sims();
      setSims(found);
      const chosen = found.length > 1 ? sim : (found[0]?.id ?? "");
      if (found.length > 1 && !chosen) return setNote("You have more than one SIM. Choose the one that people call, then tap again.");
      if (!SimCalls.dialCode(codes[what], chosen)) return setNote("Your phone app could not be opened. Please try again.");
      if (what === "on") return setAsking(true);
      SimCalls.setStraight(false); // Without forwarding, declined callers would hear nothing.
      SimCalls.stopTelling();
      keep(false);
      setNote("Your phone shows if it is off. After that, missed calls no longer go to your AI.");
    } catch (error) {
      setNote(explain(error).message);
    } finally {
      setBusy(false);
    }
  }
  const askOff = () => Alert.alert("Stop AI answering?", "Your missed calls will no longer go to your AI.", [{ text: "Keep it on", style: "cancel" }, { text: "Turn off", style: "destructive", onPress: () => void run("off") }]);

  return (
    <View style={[box.card, { gap: 14 }]}>
      <View style={{ gap: 4 }}>
        <T size="heading">{connected ? "Your AI answers for you" : "Let AI answer my calls"}</T>
        <T color={colors.text2}>People call your own number, as always. Your phone rings first. The AI takes the call when:</T>
      </View>
      {WHEN.map(([icon, text]) => <View key={text} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Icon name={icon} size={20} /><T style={{ flex: 1 }}>{text}</T></View>)}
      {sims.length > 1 && <Choice label="Which SIM do people call?" value={sim} options={sims.map(({ id, name }) => [id, name] as const)} onChange={(id) => { setNote(""); setSim(id); }} />}
      <Notice text={note} />
      {asking ? (
        <View style={{ gap: 10 }}>
          <T size="strong">Did your phone say that call forwarding is on?</T>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button text="Yes" style={{ flex: 1 }} onPress={() => keep(true)} />
            <Button text="No" color={colors.bg2} on={colors.primary} style={{ flex: 1 }} onPress={() => { keep(false); setNote("Check that this SIM has signal and balance, then tap Connect again. Some plans do not allow call forwarding. Your phone company can tell you."); }} />
          </View>
        </View>
      ) : connected ? (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Icon name="tick" size={20} color="#0f7a4c" /><T size="strong" color="#0f7a4c">Connected</T></View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button text="Connect again" color={colors.bg2} on={colors.primary} disabled={busy} style={{ flex: 1 }} onPress={() => void run("on")} />
            <Quiet text="Turn off" color={colors.errorText} disabled={busy} onPress={askOff} style={{ flex: 1 }} />
          </View>
        </>
      ) : <Forward text={busy ? "Please wait" : "Connect"} icon="call" arrow={false} disabled={busy} onPress={() => void run("on")} />}
      <T size="small" color={colors.text2}>This replaces voicemail for those calls, and your phone company may charge for forwarded calls.{shared && " When someone calls, your phone tells our server who is ringing, so the AI knows that the call is yours. We keep that scrambled, for a few minutes."}</T>
      {shared && <T size="small" color={colors.text2}>If your phone is off, has no internet, or the caller hides their number, the AI cannot know that the call is for you. It then takes no message.</T>}
    </View>
  );
}

import { useState } from "react";
import { Alert, PermissionsAndroid, Pressable, Switch, View } from "react-native";
import { explain } from "@/lib/api";
import { askForNumber, type MyLine } from "@/lib/assistant";
import { forwardingCodes, STOP } from "@/lib/forwarding";
import { letItTell } from "@/lib/watch";
import SimCalls, { type Sim } from "../../modules/simcalls";
import { Choice } from "./Assistant";
import { box } from "./Flow";
import { Icon, type IconName } from "./Icon";
import { Button, colors, Notice, T } from "./ui";

const WHEN: [IconName, string][] = [["minus", "You decline the call"], ["missed", "You do not answer"]];
const PHONE = [PermissionsAndroid.PERMISSIONS.CALL_PHONE, PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE];

/** What the person told us after switching it on. Android has no way to ask the phone company. */
const isConnected = () => !!SimCalls?.isForwarded();

const FORWARD = "Forward my calls to AI";
const REFUSED = "Check that this SIM has signal and balance, then switch it on again. Some plans do not allow call forwarding. Your phone company can tell you.";

/** Switches forwarding on or off with one tap. It uses the SIM that the person chose. */
function useForwarding({ number, shared }: { number: string; shared: boolean }) {
  const [connected, setConnected] = useState(isConnected);
  const [sims, setSims] = useState<Sim[]>([]);
  const [sim, setSim] = useState(() => SimCalls?.chosenSim() ?? "");
  const [asking, setAsking] = useState(false); // The phone has shown its answer, and only the person can see it.
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const codes = forwardingCodes(number);

  function keep(yes: boolean) {
    SimCalls?.setForwarded(yes);
    setConnected(yes);
    setAsking(false);
  }

  async function run(what: "on" | "off") {
    const code = what === "off" ? STOP : codes?.on;
    if (!SimCalls || !code) return setNote("This phone cannot be connected yet.");
    setBusy(true);
    setNote("");
    try {
      const missing = what === "on" && shared ? await letItTell() : "";
      if (missing) return setNote(missing);
      const answers = await PermissionsAndroid.requestMultiple(PHONE);
      if (PHONE.some((name) => answers[name] !== "granted")) return setNote("Allow Phone for AskByCall. It is used only to switch forwarding on and off. If Android does not ask again, open your phone’s settings.");
      const found = SimCalls.sims();
      setSims(found);
      const chosen = found.length > 1 ? (found.find(({ id }) => id === sim)?.id ?? "") : (found[0]?.id ?? "");
      if (found.length > 1 && !chosen) return setNote("You have more than one SIM. Choose the one that people call, then switch it on again.");
      if (!SimCalls.dialCode(code, chosen)) return setNote("Your phone app could not be opened. Please try again.");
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
  const answer = (yes: boolean) => {
    keep(yes);
    if (!yes) setNote(REFUSED);
  };
  const pick = (id: string) => { setNote(""); setSim(id); SimCalls?.setChosenSim(id); };
  return { connected, sims, sim, pick, asking, busy, note, turnOn: () => void run("on"), askOff, answer };
}

/** One switch for "missed calls go to my AI". The setup, Home and My Calls all use it. Without our approval, switching it on asks for that first. */
export function ForwardSwitch({ line, onLine, more }: { line: MyLine; onLine: (line: MyLine) => void; /** When the AI takes a call, and what it costs. */ more?: boolean }) {
  const ready = line.state === "ready", shared = ready && !!line.shared;
  const { sims, sim, pick, asking, connected, busy, note, turnOn, askOff, answer } = useForwarding({ number: ready ? line.number : "", shared });
  const [sending, setSending] = useState(false);
  const [wrong, setWrong] = useState("");
  const ask = () => {
    setSending(true);
    setWrong("");
    void askForNumber().then(onLine).catch((error) => setWrong(explain(error).message)).finally(() => setSending(false));
  };
  // The phone may still forward calls when the line was taken back, so it can always be switched off.
  const waiting = line.state === "asked" && !connected;
  const on = connected || asking || sending, still = busy || asking || sending || waiting;
  const turn = () => (on ? askOff() : ready ? turnOn() : ask());
  const text = asking ? "Look at what your phone says." : connected ? "On. Calls you miss or decline go to your AI."
    : waiting ? "Your request is sent. We check each one ourselves, because real calls cost money. After that, you can switch this on."
    : ready ? "Off. Only your phone rings." : "Off. Real calls need our approval first. Switch this on to ask for it.";
  return (
    <View style={[box.card, { gap: 12 }]}>
      {/* The whole row can be tapped, because a switch alone is small. */}
      <Pressable accessibilityRole="switch" accessibilityLabel={FORWARD} accessibilityHint={text} accessibilityState={{ checked: on, disabled: still }} disabled={still} onPress={turn} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 }}>
        <View style={[box.badge, connected && { backgroundColor: "#d3f2e5" }]}><Icon name={connected ? "tick" : waiting ? "clock" : "call"} color={connected ? "#0f7a4c" : colors.primary} /></View>
        <T size="strong" style={{ flex: 1 }}>{FORWARD}</T>
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants"><Switch trackColor={{ true: colors.primary, false: colors.border }} thumbColor={colors.white} value={on} disabled={still} /></View>
      </Pressable>
      <T accessibilityLiveRegion="polite" color={colors.text2}>{sending || busy ? "Please wait" : text}</T>
      {sims.length > 1 && !sims.some(({ id }) => id === sim) && <Choice label="Which SIM do people call?" value={sim} options={sims.map(({ id, name }) => [id, name] as const)} onChange={pick} />}
      <Notice text={wrong || note} />
      {asking && (
        <View style={{ gap: 10 }}>
          <T size="strong">Did your phone say that call forwarding is on?</T>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button text="Yes" style={{ flex: 1 }} onPress={() => answer(true)} />
            <Button text="No" color={colors.bg2} on={colors.primary} style={{ flex: 1 }} onPress={() => answer(false)} />
          </View>
        </View>
      )}
      {more && (
        <>
          <T size="strong">People call your own number, as always. Your phone rings first. The AI takes the call when:</T>
          {WHEN.map(([icon, when]) => <View key={when} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Icon name={icon} size={20} /><T style={{ flex: 1 }}>{when}</T></View>)}
          <T size="small" color={colors.text2}>This replaces voicemail for those calls, and your phone company may charge for forwarded calls.{shared && " When someone calls, your phone tells our server who is ringing, so the AI knows that the call is yours. We keep that scrambled, for a few minutes."}</T>
          {shared && <T size="small" color={colors.text2}>If your phone is off, has no internet, or the caller hides their number, the AI cannot know that the call is for you. It then takes no message.</T>}
        </>
      )}
    </View>
  );
}

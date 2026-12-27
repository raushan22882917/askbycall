import { router } from "expo-router";
import { useState } from "react";
import { Alert, Image, PermissionsAndroid, Pressable, StyleSheet, Switch, View } from "react-native";
import { explain } from "@/lib/api";
import { askForNumber, leaveNumber, type MyLine } from "@/lib/assistant";
import { forwardingCodes, STOP } from "@/lib/forwarding";
import { letItTell } from "@/lib/watch";
import SimCalls, { type Sim } from "../../modules/simcalls";
import { Choice } from "./Assistant";
import { box } from "./Flow";
import { Icon, type IconName } from "./Icon";
import { Press } from "./Motion";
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

  function keep(yes: boolean) {
    SimCalls?.setForwarded(yes);
    setConnected(yes);
    setAsking(false);
  }

  async function run(what: "on" | "off", to = number, tells = shared) {
    const code = what === "off" ? STOP : forwardingCodes(to)?.on;
    if (!SimCalls || !code) return setNote("This phone cannot be connected yet.");
    setBusy(true);
    setNote("");
    try {
      const missing = what === "on" && tells ? await letItTell() : "";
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
  /** Reads again what another page may have changed. */
  const refresh = () => { setConnected(isConnected()); setSim(SimCalls?.chosenSim() ?? ""); setAsking(false); setNote(""); };
  return { connected, sims, sim, pick, asking, busy, note, turnOn: (to?: string, tells?: boolean) => void run("on", to, tells), askOff, answer, refresh };
}

/** What the switch shows and does. Home shows it twice, in the header and as a card, so both use the same state. */
export function useForward(line: MyLine | null, onLine: (line: MyLine) => void) {
  const ready = line?.state === "ready", shared = ready && !!line.shared, empty = ready && !!line.empty;
  const phone = useForwarding({ number: ready ? line.number : "", shared });
  const { asking, connected, busy, note, turnOn, askOff, answer } = phone;
  const [sending, setSending] = useState(false);
  const [wrong, setWrong] = useState("");
  const send = (what: () => Promise<MyLine>, then?: (line: MyLine) => void) => {
    setSending(true);
    setWrong("");
    void what().then((line) => { onLine(line); return line; }).then(then).catch((error) => setWrong(explain(error).message)).finally(() => setSending(false));
  };
  // The phone may still forward calls when the line was taken back, so it can always be switched off.
  const waiting = line?.state === "asked" && !connected;
  const on = connected || asking, still = busy || sending;
  // Every tap gets an answer. A switch that does nothing looks broken.
  const tap = () => {
    if (asking) return Alert.alert("Is call forwarding on?", "Your phone has just shown a message about it.", [{ text: "No", style: "cancel", onPress: () => answer(false) }, { text: "Yes", onPress: () => answer(true) }]);
    if (connected) return askOff();
    if (empty) return Alert.alert("No credit in your wallet", "Your AI answers calls only when your wallet has credit.", [{ text: "Not now", style: "cancel" }, { text: "Open wallet", onPress: () => router.push("/account/wallet") }]);
    if (ready) return turnOn();
    // One tap gets a number and switches forwarding on.
    const get = () => send(askForNumber, (found) => { if (found.state === "ready" && !found.empty) turnOn(found.number, !!found.shared); });
    if (!waiting) return get();
    Alert.alert("All numbers are in use", "Your AI needs a free number to answer your calls. Please check again later.", [
      { text: "Stop waiting", style: "destructive", onPress: () => send(leaveNumber) },
      { text: "Check again", onPress: get },
      { text: "OK", style: "cancel" },
    ]);
  };
  const text = sending || busy ? "Please wait" : asking ? "Look at what your phone says." : connected && empty ? "Your wallet has no credit, so your AI takes no messages. Switch this off, or callers reach an AI that cannot help them."
    : connected ? "On. Calls you miss or decline go to your AI."
    : waiting ? "All numbers are in use now. Tap to check again."
    : empty ? "Off. Your wallet has no credit." : "Off. Only your phone rings.";
  return { ...phone, shared, empty, waiting, on, still, tap, text, note: wrong || note, refresh: () => { phone.refresh(); setWrong(""); } };
}
export type Forward = ReturnType<typeof useForward>;

/** The switch in the header of Home: the AI slides to the right while it takes the missed calls. */
export const ForwardMini = ({ forward: { on, connected, empty, waiting, still, tap, text } }: { forward: Forward }) => (
  <Press deep={0.92} accessibilityRole={waiting ? "button" : "switch"} accessibilityLabel={waiting ? `${FORWARD}, waiting for a free number` : FORWARD} accessibilityHint={text} accessibilityState={waiting ? { busy: still } : { checked: on, disabled: still }} disabled={still} onPress={tap} hitSlop={6}
    style={[look.track, connected && { backgroundColor: empty ? colors.errorText : "#16915a" }, on && !connected && { backgroundColor: colors.primary }, waiting && { backgroundColor: "#fbe3bd" }, still && { opacity: 0.6 }]}>
    {on && <View style={look.sign}><Icon name={connected ? (empty ? "minus" : "tick") : "question"} size={16} color={colors.white} /></View>}
    <Image source={require("../../assets/robot-round.png")} style={[look.thumb, on ? { right: 3 } : { left: 3 }]} accessible={false} />
    {!on && <View style={[look.sign, { left: undefined, right: 5 }]}><Icon name={waiting ? "clock" : "call"} size={16} color={waiting ? AMBER : colors.primary} /></View>}
  </Press>
);

/** One switch for "missed calls go to my AI". The setup and My Calls use it like this. Without a number, switching it on gets one first. */
export function ForwardSwitch({ line, onLine, more }: { line: MyLine; onLine: (line: MyLine) => void; more?: boolean }) {
  return <ForwardPanel forward={useForward(line, onLine)} more={more} />;
}

export function ForwardPanel({ forward, more }: { forward: Forward; /** When the AI takes a call, and what it costs. */ more?: boolean }) {
  const { sims, sim, pick, asking, connected, empty, waiting, on, still, tap, text, note, shared, answer } = forward;
  return (
    <View style={[box.card, { gap: 12 }]}>
      {/* The whole row can be tapped, because a switch alone is small. */}
      <Pressable accessibilityRole={waiting ? "button" : "switch"} accessibilityLabel={waiting ? `${FORWARD}, waiting for a free number` : FORWARD} accessibilityHint={text} accessibilityState={waiting ? { busy: still } : { checked: on, disabled: still }} disabled={still} onPress={tap} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 }}>
        <View style={[box.badge, connected && { backgroundColor: empty ? "#fde3e6" : "#d3f2e5" }]}><Icon name={connected ? (empty ? "minus" : "tick") : waiting ? "clock" : "call"} color={connected ? (empty ? colors.errorText : "#0f7a4c") : colors.primary} /></View>
        <T size="strong" style={{ flex: 1 }}>{FORWARD}</T>
        {/* A locked switch looks broken, so it is not shown while the request waits. */}
        {waiting ? <View style={look.pill}><Icon name="clock" size={16} color={AMBER} /><T size="strong" maxFontSizeMultiplier={1.2} color={AMBER} style={{ fontSize: 14, lineHeight: 19 }}>Waiting</T></View> : <View pointerEvents="none" importantForAccessibility="no-hide-descendants"><Switch trackColor={{ true: colors.primary, false: colors.border }} thumbColor={colors.white} value={on} disabled={still} /></View>}
      </Pressable>
      <T accessibilityLiveRegion="polite" color={colors.text2}>{text}</T>
      {sims.length > 1 && !sims.some(({ id }) => id === sim) && <Choice label="Which SIM do people call?" value={sim} options={sims.map(({ id, name }) => [id, name] as const)} onChange={pick} />}
      <Notice text={note} />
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

const AMBER = "#8a5200";
const look = StyleSheet.create({
  track: { width: 58, height: 32, borderRadius: 16, justifyContent: "center", backgroundColor: "#d5e3fb" },
  thumb: { position: "absolute", top: 3, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.white },
  sign: { position: "absolute", left: 7 },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 32, paddingHorizontal: 10, borderRadius: 16, backgroundColor: "#fbe3bd" },
});

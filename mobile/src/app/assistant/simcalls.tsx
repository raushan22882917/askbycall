import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, PermissionsAndroid, View } from "react-native";
import { Pill } from "@/components/CallCard";
import { box, Flow, Toggle } from "@/components/Flow";
import { Icon } from "@/components/Icon";
import { Forward } from "@/components/Intro";
import { Press } from "@/components/Motion";
import { About, Pictures } from "@/components/Tiles";
import { Button, colors, Notice, Quiet, T } from "@/components/ui";
import { getOverview, getReceptionist, recently, type SessionRow } from "@/lib/assistant";
import { readCalls, takenByAi, type SimCall } from "@/lib/simcalls";
import SimCalls from "../../../modules/simcalls";

const CONTACTS = PermissionsAndroid.PERMISSIONS.READ_CONTACTS;

const ABOUT = "Android asks you to choose AskByCall as the caller ID and spam app. It only notes the number and time. It does not answer or record calls, and the list stays on this phone.\n\nIf the shared AI number answers your calls, our server is told who is ringing, for a few minutes.\n\nIt declines calls only while you are busy and chose to send them to your AI.";

/** Incoming calls on the phone's own SIM, and which of them the AI took. The list stays on the phone. */
export default function OnYourSim() {
  const [on, setOn] = useState(() => !!SimCalls?.isOn());
  const [calls, setCalls] = useState<SimCall[]>(() => readCalls(SimCalls?.read() ?? "[]"));
  const [contacts, setContacts] = useState(false);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [note, setNote] = useState("");

  useFocusEffect(useCallback(() => {
    setOn(!!SimCalls?.isOn());
    setCalls(readCalls(SimCalls?.read() ?? "[]"));
    PermissionsAndroid.check(CONTACTS).then(setContacts).catch(() => {});
    getOverview().then((all) => setSessions(all.sessions)).catch(() => {});
    getReceptionist().then(({ line }) => SimCalls?.setInvite(line.state === "ready" && !line.shared)).catch(() => {});
  }, []));

  async function turn(wanted: boolean) {
    setNote("");
    if (!wanted) {
      SimCalls?.turnOff();
      return setOn(false);
    }
    const yes = await SimCalls?.turnOn().catch(() => false);
    setOn(!!yes);
    if (!yes) return setNote("AskByCall was not chosen, so it cannot see calls. You can try again.");
    await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).catch(() => {});
  }
  async function addContacts() {
    const answer = await PermissionsAndroid.request(CONTACTS).catch(() => "denied");
    setContacts(answer === "granted");
    if (answer !== "granted") setNote("Without this, calls from your saved contacts are not in the list.");
  }
  const clear = () => Alert.alert("Clear this list?", "It is only on this phone. The AI’s own calls stay.", [{ text: "Keep it", style: "cancel" }, { text: "Clear", style: "destructive", onPress: () => { SimCalls?.clear(); setCalls([]); } }]);
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

  return (
    <Flow title="Calls on your SIM" side={<About title="Calls on your SIM" text={ABOUT} />} onBack={leave} foot={on && <Forward text="Add AI to a call" icon="plus" arrow={false} onPress={() => router.push("/assistant/join")} />}>
      <View style={[box.card, { gap: 8 }]}>
        <Toggle text="Note who calls my SIM" on={on} onChange={(wanted) => void turn(wanted)} />
        <Pictures items={[["note", "Number and time"], ["mute", "Never records"], ["lock", "List stays here"]]} />
        <Notice text={note} />
      </View>
      {on && !contacts && (
        <View style={[box.card, { gap: 12 }]}>
          <T>Calls from saved contacts are hidden. AskByCall does not read their names.</T>
          <Button text="Also note my contacts" color={colors.bg2} on={colors.primary} onPress={() => void addContacts()} />
        </View>
      )}
      {calls.length ? calls.map((call) => <Row key={call.at} call={call} session={takenByAi(call, sessions)} />) : on && <View style={box.card}><T color={colors.text2}>No calls yet</T></View>}
      {calls.length > 0 && <Quiet text="Clear this list" color={colors.errorText} onPress={clear} />}
    </Flow>
  );
}

function Row({ call, session }: { call: SimCall; session?: SessionRow }) {
  const who = call.number ?? "Hidden number", when = recently(new Date(call.at).toISOString());
  return (
    <Press accessibilityRole={session ? "button" : undefined} accessibilityLabel={`${who}. ${when}. ${session ? "AI took it" : call.sent ? "Sent to your AI" : "Rang on your phone"}`} disabled={!session} onPress={() => session && router.push({ pathname: "/assistant/details/[id]", params: { id: session.id } })} style={[box.card, { flexDirection: "row", alignItems: "center", gap: 12 }]}>
      <View style={box.badge}><Icon name="in" /></View>
      <View style={{ flex: 1, gap: 4 }}>
        <T size="strong">{who}</T>
        <T size="small" color={colors.text2}>{when}</T>
        <View style={{ flexDirection: "row" }}>{session ? <Pill text="AI took it" icon="check" color="#0f7a4c" back="#d3f2e5" /> : call.sent ? <Pill text="Sent to your AI" icon="follow" color="#1a56c4" back="#d5e6fd" /> : <Pill text="Rang on your phone" icon="call" color="#1a56c4" back="#d5e6fd" />}</View>
      </View>
      {session && <Icon name="chevron" size={18} color={colors.text2} />}
    </Press>
  );
}

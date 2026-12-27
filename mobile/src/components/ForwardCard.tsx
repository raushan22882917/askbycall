import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { explain } from "@/lib/api";
import { askForNumber, getReceptionist, type MyLine } from "@/lib/assistant";
import { useSession } from "@/lib/session";
import SimCalls from "../../modules/simcalls";
import { FORWARD, Forwarding, useForwarding } from "./ConnectCalls";
import { box } from "./Flow";
import { Icon } from "./Icon";
import { Forward } from "./Intro";
import { colors, Notice, Quiet, T } from "./ui";

/** Call forwarding on Home, in one tap. Before the person has an AI number, the same button asks for it. */
export function ForwardCard() {
  const { me } = useSession();
  const ready = me?.set_up !== false; // Home is already open behind the first setup.
  const [visit, setVisit] = useState(0);
  const [line, setLine] = useState<MyLine | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  // Read again each time Home is opened, because the number or the forwarding may have changed on another page.
  useFocusEffect(useCallback(() => {
    if (!ready) return;
    setVisit((now) => now + 1);
    getReceptionist().then((found) => setLine(found.line)).catch(() => {});
  }, [ready]));
  if (!SimCalls || !line) return null;
  if (line.state === "ready") return <Ready key={visit} number={line.number} shared={!!line.shared} />;

  async function ask() {
    setBusy(true);
    setNote("");
    await askForNumber().then(setLine).catch((error) => setNote(explain(error).message));
    setBusy(false);
  }
  return (
    <View style={[box.card, { gap: 12 }]}>
      <Title text="Let AI take your missed calls" />
      {line.state === "asked" ? <T color={colors.text2}>Your request is sent. We check each one ourselves, because real calls cost money. When it is ready, one tap here forwards your calls.</T> : (
        <>
          <T color={colors.text2}>Real calls need our approval first. Tap once to ask for it.</T>
          <Notice text={note} />
          <Forward text={busy ? "Please wait" : FORWARD} icon="call" arrow={false} disabled={busy} onPress={() => void ask()} />
        </>
      )}
    </View>
  );
}

const Title = ({ text, on }: { text: string; on?: boolean }) => (
  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Icon name={on ? "tick" : "missed"} color={on ? "#0f7a4c" : colors.primary} /><T size="strong" style={{ flex: 1 }}>{text}</T></View>
);

function Ready({ number, shared }: { number: string; shared: boolean }) {
  const work = useForwarding({ number, shared });
  return (
    <View style={[box.card, { gap: 12 }]}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <View style={{ flex: 1 }}><Title on={work.connected} text={work.connected ? "Missed calls go to your AI" : "Let AI take your missed calls"} /></View>
        {work.connected && !work.asking && <Quiet text="Turn off" label="Turn off call forwarding" color={colors.errorText} disabled={work.busy} onPress={work.askOff} />}
      </View>
      {!work.connected && !work.asking && <T color={colors.text2}>Your phone rings first. Calls you miss or decline go to your AI. Your phone company may charge for forwarded calls.</T>}
      <Forwarding {...work} />
      {!work.connected && !work.asking && <Forward text={work.busy ? "Please wait" : FORWARD} icon="call" arrow={false} disabled={work.busy} onPress={work.turnOn} />}
    </View>
  );
}

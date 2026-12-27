import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { AllowConnected } from "@/components/Allow";
import { LiveCall } from "@/components/LiveCall";
import { box } from "@/components/Flow";
import { Go } from "@/components/Leads";
import { NumberCard } from "@/components/NumberCard";
import { StatusCard } from "@/components/StatusCard";
import { Back, Trouble } from "@/components/Assistant";
import { History } from "@/components/CallCard";
import { Chosen, ReceptionistSettings } from "@/components/ReceptionistSetup";
import { Button, colors, Notice, Page, Quiet, Rule, T, Waiting } from "@/components/ui";
import { explain } from "@/lib/api";
import SimCalls from "../../../modules/simcalls";
import { getOverview, getReceptionist, type Overview, type Receptionist } from "@/lib/assistant";
import { useAssistantCall } from "@/lib/useAssistantCall";

export default function Incoming() {
  const [all, setAll] = useState<Overview | null>(null);
  const [phone, setPhone] = useState<Receptionist | null>(null);
  const { change } = useLocalSearchParams<{ change?: string }>();
  const [changing, setChanging] = useState(change === "yes");
  const [trouble, setTrouble] = useState("");
  const call = useAssistantCall(useCallback((id: string) => router.push({ pathname: "/assistant/talk/[id]", params: { id } }), []));

  useFocusEffect(useCallback(() => {
    getOverview().then((found) => { setAll(found); setTrouble(""); }).catch((error) => setTrouble(explain(error).message));
    getReceptionist().then(setPhone).catch(() => {});
  }, []));

  if (call.phase !== "idle") return <LiveCall call={call} kind="incoming" who="Your AI Receptionist" about="It answers for you, asks who is calling and why, and writes down the message." />;
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const gate = phone?.line.state === "ready" && !phone.line.shared && <AllowConnected out="Go back" onOut={leave} />;
  if (all && changing)
    return <>{gate}<ReceptionistSettings settings={all.settings} onLeave={change === "yes" ? leave : () => setChanging(false)} onDone={(settings) => { setAll({ ...all, settings: { ...all.settings, ...settings } }); setChanging(false); }} /></>;
  return (
    <Page>
      {gate}
      <Back>{all && <Quiet text="Change" label="Change the settings" onPress={() => setChanging(true)} style={{ paddingHorizontal: 0 }} />}</Back>
      <T size="title">AI Receptionist</T>
      {!all ? (trouble ? <Notice text={trouble} /> : <Waiting />) : (
        <>
          {phone?.status !== undefined && <StatusCard status={phone.status} />}
          {phone && <NumberCard phone={phone} />}
          <View style={box.card}>
            {!!SimCalls?.isPossible() && <><Go icon="in" text="Calls on your SIM" detail="See who called your own number" onPress={() => router.push("/assistant/simcalls")} /><Rule /></>}
            <Go icon="plus" text="Add AI to a call" detail="It joins while you talk and takes notes" onPress={() => router.push("/assistant/join")} />
          </View>
          <View style={{ padding: 16, borderRadius: 24, backgroundColor: colors.card }}><Chosen settings={all.settings} /></View>
          <View style={{ gap: 8 }}>
            <T size="heading">Try it now</T>
            <T>You play the caller, such as a delivery person. This test does not use your number. Only the words are saved, not the sound.</T>
          </View>
          <Notice text={trouble} />
          <Trouble problem={call.problem} />
          <Button text="Start test call" onPress={() => call.start("incoming")} />
          <T size="heading">Messages</T>
          <History rows={all.sessions.filter((row) => row.kind === "incoming")} empty="Messages from callers will be here." />
        </>
      )}
    </Page>
  );
}

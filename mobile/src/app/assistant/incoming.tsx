import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { Back, History, LiveTalk, Trouble } from "@/components/Assistant";
import { Chosen, ReceptionistSetup } from "@/components/ReceptionistSetup";
import { Button, colors, Notice, Page, Quiet, T, Waiting } from "@/components/ui";
import { explain } from "@/lib/api";
import { getOverview, type Overview } from "@/lib/assistant";
import { useAssistantCall } from "@/lib/useAssistantCall";

export default function Incoming() {
  const [all, setAll] = useState<Overview | null>(null);
  const [changing, setChanging] = useState(false);
  const [trouble, setTrouble] = useState("");
  const call = useAssistantCall(useCallback((id: string) => router.push({ pathname: "/assistant/talk/[id]", params: { id } }), []));

  useFocusEffect(useCallback(() => {
    getOverview().then((found) => { setAll(found); setTrouble(""); }).catch((error) => setTrouble(explain(error).message));
  }, []));

  if (call.phase !== "idle") return <LiveTalk call={call} you="the caller" />;
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (all && (changing || !all.settings.handling))
    return <ReceptionistSetup settings={all.settings} onLeave={changing ? () => setChanging(false) : leave} onDone={(settings) => { setAll({ ...all, settings }); setChanging(false); }} />;
  return (
    <Page>
      <Back>{all && <Quiet text="Change" label="Change the setup" onPress={() => setChanging(true)} style={{ paddingHorizontal: 0 }} />}</Back>
      <T size="title">AI Receptionist</T>
      {!all ? (trouble ? <Notice text={trouble} /> : <Waiting />) : (
        <>
          <View style={{ padding: 16, borderRadius: 18, backgroundColor: colors.card }}><Chosen settings={all.settings} /></View>
          <View style={{ gap: 8 }}>
            <T size="heading">Try it now</T>
            <T>You play the caller, such as a delivery person. No real phone rings yet. Only the words are saved, not the sound.</T>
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

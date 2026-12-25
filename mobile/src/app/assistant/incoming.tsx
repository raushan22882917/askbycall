import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { Back, Choice, History, LiveTalk, Trouble } from "@/components/Assistant";
import { Button, colors, Field, Notice, Page, T, Waiting } from "@/components/ui";
import { explain } from "@/lib/api";
import { getOverview, saveAssistant, type Language, type Overview } from "@/lib/assistant";
import { useAssistantCall } from "@/lib/useAssistantCall";

export default function Incoming() {
  const [all, setAll] = useState<Overview | null>(null);
  const [language, setLanguage] = useState<Language>("hi");
  const [note, setNote] = useState("");
  const [trouble, setTrouble] = useState("");
  const call = useAssistantCall(useCallback((id: string) => router.push({ pathname: "/assistant/talk/[id]", params: { id } }), []));

  useFocusEffect(useCallback(() => {
    getOverview().then((found) => {
      setAll(found);
      setLanguage(found.settings.language);
      setNote(found.settings.note);
      setTrouble("");
    }).catch((error) => setTrouble(explain(error).message));
  }, []));

  async function start() {
    setTrouble("");
    try {
      await saveAssistant(language, note);
    } catch (error) {
      return setTrouble(explain(error).message);
    }
    call.start("incoming");
  }

  if (call.phase !== "idle") return <LiveTalk call={call} you="the caller" />;
  return (
    <Page>
      <Back />
      <T size="title">Answer calls for me</T>
      <T color={colors.text2}>When you cannot talk, the AI says it is your assistant, asks who is calling and why, and writes it down for you.</T>
      {!all ? (trouble ? <Notice text={trouble} /> : <Waiting />) : (
        <>
          <Choice label="First language" value={language} onChange={setLanguage} options={[["hi", "Hindi"], ["en", "English"]]} />
          <T size="small" color={colors.text2} style={{ marginTop: -12 }}>It changes to the caller’s language by itself.</T>
          <Field label="What it may tell callers" hint="Leave this empty to keep everything private" placeholder="I am free after 6 PM" value={note} onChangeText={setNote} maxLength={400} multiline />
          <View style={{ gap: 8 }}>
            <T size="heading">Try it now</T>
            <T>You play the caller, such as a delivery person. No real phone rings yet. Only the words are saved, not the sound.</T>
          </View>
          <Notice text={trouble} />
          <Trouble problem={call.problem} />
          <Button text="Start test call" onPress={start} />
          <T size="heading">Messages</T>
          <History rows={all.sessions.filter((row) => row.kind === "incoming")} empty="Messages from callers will be here." />
        </>
      )}
    </Page>
  );
}

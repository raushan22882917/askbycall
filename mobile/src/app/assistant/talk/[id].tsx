import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { Back, IncomingCard, OutgoingCard, Reminders } from "@/components/Assistant";
import { Talk } from "@/components/Result";
import { Button, colors, Notice, Page, Quiet, T, Waiting } from "@/components/ui";
import { explain } from "@/lib/api";
import { asLines, deleteTalk, finishTalk, getTalk, LANGUAGES, moment, type SessionDetail } from "@/lib/assistant";
import { clock } from "@/lib/lines";

const LANGUAGE = Object.fromEntries(LANGUAGES);

/** The saved report of one call, with every word that was said. */
export default function Report() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [talk, setTalk] = useState<SessionDetail | null>(null);
  const [trouble, setTrouble] = useState("");

  const load = useCallback(() => {
    // A call without a report was cut off, so its report is written now.
    getTalk(id).then((found) => (found.report ? found : finishTalk(id))).then(setTalk).catch((error) => setTrouble(explain(error).message));
  }, [id]);
  useEffect(load, [load]);

  const askDelete = () =>
    Alert.alert("Delete this call?", "This deletes its report, words and reminders. It cannot be undone.", [
      { text: "Keep it", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteTalk(id).then(() => router.back()).catch((error) => setTrouble(explain(error).message)) },
    ]);

  if (!talk?.report)
    return <Page><Back />{trouble ? <><Notice text={trouble} /><Button text="Try again" onPress={() => { setTrouble(""); load(); }} /></> : <><T size="heading">Getting the report</T><Waiting /></>}</Page>;
  const { report, reminders } = talk;
  const incoming = report.kind === "incoming";
  const lines = asLines(talk.lines);
  return (
    <Page>
      <Back><Quiet text="Delete" color={colors.errorText} onPress={askDelete} style={{ paddingHorizontal: 0 }} /></Back>
      <View style={{ gap: 4 }}>
        <T size="title">{incoming ? "Message for you" : `Call to ${talk.contact}`}</T>
        <T color={colors.text2}>{[talk.phone ?? talk.from, moment(talk.started_at), `${clock(talk.seconds ?? 0)} long`, LANGUAGE[talk.language]].filter(Boolean).join(", ")}</T>
        <T size="small" color={colors.muted}>{talk.real ? "Real phone call to your AI’s number." : "Test call. No real phone rang."}</T>
      </View>
      <Notice text={trouble} />
      {incoming ? <IncomingCard report={report} /> : <OutgoingCard report={report} lines={talk.lines} />}
      {reminders.length > 0 && <View><T size="heading">Things to do</T><Reminders list={reminders} /></View>}
      {!incoming && talk.task_id && <Button text="Call again" color={colors.bg2} on={colors.primary} onPress={() => router.push({ pathname: "/assistant/task/[id]", params: { id: talk.task_id! } })} />}
      {lines.length > 0 && <><T size="heading">Everything that was said</T><Talk lines={lines} place={incoming ? report.caller_name ?? "Caller" : talk.contact ?? "They"} /></>}
    </Page>
  );
}

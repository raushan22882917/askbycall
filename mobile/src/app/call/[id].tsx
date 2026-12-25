import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, BackHandler, Linking, View } from "react-native";
import { LiveCard } from "@/components/LiveCard";
import { Playback } from "@/components/Playback";
import { ResultCard, Talk } from "@/components/Result";
import { Button, colors, Field, Notice, Page, Quiet, T, Waiting } from "@/components/ui";
import { deleteCall, explain, getCall, writePlan, type CallDetail, type Card } from "@/lib/api";
import { deleteRecordings, savedRecording } from "@/lib/recordings";
import { useVoiceCall } from "@/lib/useVoiceCall";

const EMPTY: Card = { place: "", goal: "", questions: "", limits: "", details: "" };
const FIELDS: { key: keyof Card; label: string; max: number; hint?: string; long?: boolean }[] = [
  { key: "place", label: "Who to call", max: 80 },
  { key: "goal", label: "What you want", max: 300, long: true },
  { key: "questions", label: "Questions to ask", max: 400, long: true },
  { key: "limits", label: "Limits the AI must not cross", max: 300, long: true, hint: "Days, times or prices. Leave empty if there are none" },
  { key: "details", label: "What the AI may share", max: 300, long: true, hint: "Anything not written here stays private" },
];

export default function Call() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [call, setCall] = useState<CallDetail | null>(null);
  const [card, setCard] = useState(EMPTY);
  const [planning, setPlanning] = useState(true);
  const [showResult, setShowResult] = useState(false);
  const [note, setNote] = useState("");

  const voice = useVoiceCall(id, useCallback((practice, result, lines) => {
    setCall((was) => was && { ...was, call: practice, result, lines });
    setShowResult(true);
  }, []));

  const load = useCallback(() => {
    getCall(id)
      .then((opened) => {
        setCall(opened);
        setShowResult(!!opened.result);
        if (opened.card) setCard(opened.card);
        else return writePlan(id).then(setCard);
      })
      .catch((error) => setNote(explain(error).message))
      .finally(() => setPlanning(false));
  }, [id]);
  useEffect(load, [load]);

  // The Android back button ends a live call first, so it is never left running unseen.
  const { live, end } = voice;
  useEffect(() => {
    if (!live) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => (end(), true));
    return () => back.remove();
  }, [live, end]);

  const askDelete = () =>
    Alert.alert("Delete this call?", "This also deletes its result and recording. It cannot be undone.", [
      { text: "Keep it", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteCall(id).then(() => { deleteRecordings(id); router.back(); }).catch((error) => setNote(explain(error).message)) },
    ]);

  if (live) return <><Stack.Screen options={{ gestureEnabled: false }} /><LiveCall voice={voice} place={card.place} /></>;

  const checking = voice.phase === "checking";
  const recording = savedRecording(id, call?.call ?? null);
  const wrong = voice.problem?.fields ?? {};
  return (
    <Page>
      <Stack.Screen options={{ gestureEnabled: true }} />
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Quiet text="All calls" label="Back to all calls" onPress={() => router.back()} style={{ paddingHorizontal: 0 }} />
        {call && !checking && <Quiet text="Delete" color={colors.errorText} onPress={askDelete} style={{ paddingHorizontal: 0 }} />}
      </View>
      {call && <T size="title">{call.request}</T>}

      {checking || voice.phase === "unchecked" ? (
        <>
          <T size="heading">{checking ? "Checking what was said" : "Not checked yet"}</T>
          {checking ? <><T color={colors.text2}>Looking for the exact words that prove the answer.</T><Waiting /></> : <><Notice text={voice.problem?.message} /><Button text="Check again" onPress={voice.check} /></>}
          <Talk lines={voice.lines} place={card.place} />
        </>
      ) : showResult && call?.result ? (
        <>
          <ResultCard result={call.result} />
          {recording && <Playback key={recording} file={recording} />}
          <Button text="Practise again" onPress={() => setShowResult(false)} />
          {!!call.lines?.length && <><T size="heading">Everything that was said</T><Talk lines={call.lines} place={card.place} /></>}
        </>
      ) : !call ? (planning ? <Waiting /> : <><Notice text={note} /><Button text="Try again" onPress={() => { setNote(""); setPlanning(true); load(); }} /></>) : (
        <>
          <T size="heading">{planning ? "Writing the call plan" : "Check the call plan"}</T>
          {planning && <Waiting />}
          {FIELDS.map(({ key, label, max, hint, long }) => (
            <Field key={key} label={label} hint={hint} error={wrong[key]} value={card[key]} maxLength={max} multiline={long} editable={!planning} onChangeText={(text) => setCard((all) => ({ ...all, [key]: text }))} />
          ))}
          <View style={{ gap: 8 }}>
            <T size="heading">You play the other person</T>
            <T>The AI talks to you as if you were {card.place || "the person it calls"}. No phone rings. A call lasts up to 3 minutes.</T>
            <T size="small" color={colors.text2}>The recording is saved only on this phone, so you can play it back. AskByCall keeps the words and the result until you delete the call.</T>
          </View>
          <Notice text={voice.problem?.message || note} />
          {voice.needsPermission && <Quiet text="Open settings" onPress={() => Linking.openSettings()} />}
          <Button text="Start practice call" disabled={planning} onPress={() => { setNote(""); voice.start(card); }} />
          {call.result && <Quiet text="Last result" onPress={() => setShowResult(true)} />}
        </>
      )}
    </Page>
  );
}

function LiveCall({ voice, place }: { voice: ReturnType<typeof useVoiceCall>; place: string }) {
  const state = voice.phase === "connecting" ? "Connecting" : voice.phase === "speaking" ? "AI is speaking" : "Listening to you";
  return (
    <Page>
      <LiveCard who={`You are ${place}`} state={state} seconds={voice.seconds} levels={voice.levels} onEnd={voice.end} />
      {voice.lines.length === 0 && <T color={colors.text2}>The words of the call appear here. Answer the AI as {place} would. The call ends if you leave the app.</T>}
      <Talk lines={[...voice.lines].reverse()} place={place} />
    </Page>
  );
}

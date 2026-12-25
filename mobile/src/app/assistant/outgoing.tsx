import DateTimePicker from "@react-native-community/datetimepicker";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, Platform, View } from "react-native";
import { Back, Choice, History, Plans, Trouble } from "@/components/Assistant";
import { Button, colors, Field, Notice, Page, T, Waiting } from "@/components/ui";
import { explain, Problem } from "@/lib/api";
import { addTask, getOverview, type Language, type Overview } from "@/lib/assistant";
import { useVoiceNote } from "@/lib/useVoiceNote";

// The quick buttons of the home screen open this page with one thing ready.
const MODES = {
  speak: ["Speak & Call", "Say what you need. You check the plan before anything happens."],
  translate: ["Translate Call", "Tell us in your own words. The AI speaks to them in their language, and you get the report in yours."],
  script: ["Call Script", "Say what the call is about. The AI writes what to ask, and you can change every line."],
  schedule: ["Schedule Call", "Choose when the call should be made. The time is saved in the plan. AskByCall does not call by itself yet, so you start it."],
} as const;
const PLAIN = ["Make a call for me", "Say or type what you need. You check the plan before anything happens."] as const;

const nextHour = () => new Date(new Date().setMinutes(60, 0, 0));
const inWords = (time: Date) => `${time.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}, ${time.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }).toUpperCase()}`;

export default function Outgoing() {
  const { mode } = useLocalSearchParams<{ mode?: keyof typeof MODES }>();
  const [title, about] = (mode && MODES[mode]) || PLAIN;
  const [all, setAll] = useState<Overview | null>(null);
  const [words, setWords] = useState("");
  const [theirs, setTheirs] = useState<Language>("en");
  const [time, setTime] = useState(nextHour);
  const [today] = useState(() => new Date());
  const [picking, setPicking] = useState<"date" | "time" | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const voice = useVoiceNote((said) => setWords((was) => `${was} ${said}`.trim().slice(0, 500)));

  useFocusEffect(useCallback(() => {
    getOverview().then(setAll).catch((error) => setProblem(explain(error)));
  }, []));

  const { listen } = voice;
  const started = useRef(false);
  useEffect(() => {
    if (mode !== "speak" || started.current) return;
    started.current = true;
    listen();
  }, [mode, listen]);

  async function write() {
    Keyboard.dismiss();
    setProblem(null);
    if (mode === "schedule" && time.getTime() < Date.now()) return setProblem(new Problem("This time has passed. Choose a later time."));
    setBusy(true);
    try {
      const id = await addTask(words, { language: mode === "translate" ? theirs : undefined, when: mode === "schedule" ? inWords(time) : undefined });
      setWords("");
      router.push({ pathname: "/assistant/task/[id]", params: { id } });
    } catch (error) {
      setProblem(explain(error));
    }
    setBusy(false);
  }

  const listening = voice.state === "listening";
  return (
    <Page>
      <Back />
      <T size="title">{title}</T>
      <T color={colors.text2}>{about}</T>
      {mode === "translate" && <Choice label="They speak" value={theirs} onChange={setTheirs} options={[["en", "English"], ["hi", "Hindi"]]} />}
      {mode === "schedule" && (
        <View style={{ gap: 8 }}>
          <T size="strong">Call on {inWords(time)}</T>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Button text="Change day" color={colors.bg2} on={colors.primary} onPress={() => { Keyboard.dismiss(); setPicking("date"); }} style={{ flex: 1 }} />
            <Button text="Change time" color={colors.bg2} on={colors.primary} onPress={() => { Keyboard.dismiss(); setPicking("time"); }} style={{ flex: 1 }} />
          </View>
          {picking && (
            <DateTimePicker key={picking} value={time} mode={picking} display={Platform.OS === "ios" ? "spinner" : "default"} accentColor={colors.primary} themeVariant="light" minimumDate={picking === "date" ? today : undefined}
              onValueChange={(_, date) => { setTime(date); if (Platform.OS !== "ios") setPicking(null); }} onDismiss={() => setPicking(null)} />
          )}
        </View>
      )}
      <Field label="What should the AI find out?" placeholder="Ask the doctor’s clinic for a time tomorrow after 5 PM, and the fee" value={words} onChangeText={setWords} maxLength={500} multiline error={problem?.fields.request} editable={!busy && voice.state === "idle"} />
      {listening && <T color={colors.text2} accessibilityLiveRegion="polite">Listening. Stop talking when you are done.</T>}
      <Trouble problem={voice.problem} />
      <Notice text={problem?.message} />
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Button text={listening ? "Cancel" : voice.state === "writing" ? "Writing it down" : "Speak"} color={colors.bg2} on={colors.primary} disabled={busy || voice.state === "writing"} onPress={listening ? voice.cancel : voice.listen} style={{ flex: 1 }} />
        <Button text={busy ? "Writing the plan" : "Make the plan"} disabled={busy || voice.state !== "idle" || !words.trim()} onPress={write} style={{ flex: 1 }} />
      </View>
      {!all ? !problem && <Waiting /> : (
        <>
          {all.tasks.length > 0 && <View><T size="heading">Plans not called yet</T><Plans tasks={all.tasks} /></View>}
          <T size="heading">Reports</T>
          <History rows={all.sessions.filter((row) => row.kind === "outgoing")} empty="Reports of your calls will be here." />
        </>
      )}
    </Page>
  );
}

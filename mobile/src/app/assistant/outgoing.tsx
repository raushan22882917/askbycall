import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Image, Keyboard, Pressable, StyleSheet, View } from "react-native";
import { Plans, Trouble } from "@/components/Assistant";
import { History } from "@/components/CallCard";
import { CallDetails, inWords, nextHour, TASK_STEPS, type Details } from "@/components/CallDetails";
import { box, Flow, Steps } from "@/components/Flow";
import { Icon, type IconName } from "@/components/Icon";
import { Forward } from "@/components/Intro";
import { colors, Field, Notice, Rule, T, Waiting } from "@/components/ui";
import { explain, type Problem } from "@/lib/api";
import { addTask, getOverview, type Overview } from "@/lib/assistant";
import { useVoiceNote } from "@/lib/useVoiceNote";

// The quick buttons of the home screen open the form with one thing ready.
const MODES = {
  new: ["Create Calling Task", "Tell us the task, the contact and what you want to know or do."],
  speak: ["Speak & Call", "Say what you need. You check the plan before anything happens."],
  translate: ["Translate Call", "Tell us in your own words. The AI speaks to them in their language, and Sarvam Translate shows you what each side said."],
  script: ["Call Script", "Say what the call is about. The AI writes what to ask, and you can change every line."],
  schedule: ["Schedule Call", "Choose when the call should be made, and say what it is about."],
} as const;
type Mode = keyof typeof MODES;

const CAN: [IconName, string, string][] = [
  ["calendar", "Book & Schedule", "Doctor, salon, service and more."],
  ["info", "Get Information", "Prices, availability, status and details."],
  ["bolt", "Follow Up", "Repairs, deliveries and requests."],
];
const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

export default function Outgoing() {
  const { mode } = useLocalSearchParams<{ mode?: Mode }>();
  return mode && MODES[mode] ? <Create mode={mode} /> : <Welcome />;
}

function Welcome() {
  const [all, setAll] = useState<Overview | null>(null);
  const [trouble, setTrouble] = useState("");
  useFocusEffect(useCallback(() => {
    getOverview().then((found) => { setAll(found); setTrouble(""); }).catch((error) => setTrouble(explain(error).message));
  }, []));
  const reports = all?.sessions.filter((row) => row.kind === "outgoing") ?? [];
  return (
    <Flow title="AI Caller" onBack={leave} foot={<Forward text="Create a Calling Task" onPress={() => router.push({ pathname: "/assistant/outgoing", params: { mode: "new" } })} />}>
      <View style={look.hero}>
        <Image source={require("../../../assets/caller-back.png")} style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]} resizeMode="stretch" accessible={false} />
        <Image source={require("../../../assets/robot-out.png")} style={{ width: 214, height: 150 }} accessible={false} />
      </View>
      <View style={{ gap: 4 }}>
        <T size="title" style={{ textAlign: "center" }}>Your AI Caller</T>
        <T color={colors.text2} style={{ textAlign: "center" }}>It asks your questions, books when you allow it, and brings back the answers.</T>
      </View>
      <View style={[box.card, { paddingVertical: 4 }]}>
        {CAN.map(([icon, title, text], i) => (
          <View key={title}>
            {i > 0 && <Rule />}
            <View accessible style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12 }}>
              <View style={box.badge}><Icon name={icon} /></View>
              <View style={{ flex: 1 }}><T size="strong">{title}</T><T size="small" color={colors.text2}>{text}</T></View>
            </View>
          </View>
        ))}
      </View>
      <Notice text={trouble} />
      {!all ? !trouble && <Waiting /> : (
        <>
          {all.tasks.length > 0 && <View><T size="heading">Plans not called yet</T><Plans tasks={all.tasks} /></View>}
          {reports.length > 0 && <View><T size="heading">Reports</T><History rows={reports} empty="" /></View>}
        </>
      )}
    </Flow>
  );
}

function Create({ mode }: { mode: Mode }) {
  const [title, about] = MODES[mode];
  const [words, setWords] = useState("");
  const [details, setDetails] = useState<Details>(() => ({ contact: "", phone: "", language: mode === "translate" ? "en" : null, when: mode === "schedule" ? inWords(nextHour()) : "" }));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const voice = useVoiceNote((said) => setWords((was) => `${was} ${said}`.trim().slice(0, 500)));

  const { listen } = voice;
  const started = useRef(false);
  useEffect(() => {
    if (mode !== "speak" || started.current) return;
    started.current = true;
    listen();
  }, [mode, listen]);

  async function next() {
    Keyboard.dismiss();
    setProblem(null);
    setBusy(true);
    try {
      const id = await addTask(words, { ...details, language: details.language ?? undefined });
      // The form is left behind, so going back does not make the same plan twice.
      router.replace({ pathname: "/assistant/task/[id]", params: { id } });
    } catch (error) {
      setProblem(explain(error));
      setBusy(false);
    }
  }

  const listening = voice.state === "listening";
  return (
    <Flow title={title} onBack={leave} foot={<Forward text={busy ? "Writing the script" : "Next"} disabled={busy || voice.state !== "idle" || words.trim().length < 3} arrow={false} onPress={next} />}>
      <Steps names={TASK_STEPS} at={0} />
      <View style={{ gap: 12 }}>
        <T color={colors.text2}>{about}</T>
        <Field label="What do you want the AI to call for?" placeholder="Ask the doctor’s clinic for a time tomorrow after 5 PM, and the fee" value={words} onChangeText={setWords} maxLength={500} multiline error={problem?.fields.request}
          hint={listening ? "Listening. Stop talking when you are done" : voice.state === "writing" ? "Writing it down" : `${words.length}/500`} editable={!busy && voice.state === "idle"} style={{ minHeight: 104 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={listening ? "Stop listening" : "Speak"} disabled={busy || voice.state === "writing"} onPress={listening ? voice.finish : voice.listen} style={[look.mic, listening && { backgroundColor: colors.primary }]}>
            <Icon name="mic" color={listening ? colors.white : colors.primary} />
          </Pressable>
        </Field>
        <Trouble problem={voice.problem} />
      </View>
      <CallDetails value={details} onChange={(part) => setDetails((now) => ({ ...now, ...part }))} errors={problem?.fields ?? {}} open={mode === "translate" ? "language" : mode === "schedule" ? "when" : null} />
      <Notice text={problem?.message} />
    </Flow>
  );
}

const look = StyleSheet.create({
  hero: { height: 170, marginHorizontal: -16, marginTop: -12, alignItems: "center", justifyContent: "center" },
  mic: { alignSelf: "flex-end", width: 48, height: 48, margin: 4, borderRadius: 24, alignItems: "center", justifyContent: "center" },
});

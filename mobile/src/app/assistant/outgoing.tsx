import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, StyleSheet } from "react-native";
import { Trouble } from "@/components/Assistant";
import { inWords, soonest, QuestionList, Speaks, TASK_STEPS, When, Who, type Details } from "@/components/CallDetails";
import { Flow, Part, Steps } from "@/components/Flow";
import { Icon } from "@/components/Icon";
import { Forward } from "@/components/Intro";
import { About } from "@/components/Tiles";
import { colors, Field, Notice, T } from "@/components/ui";
import { explain, type Problem } from "@/lib/api";
import { addTask, getCalling } from "@/lib/assistant";
import { LONGEST_REQUEST, writeRequest } from "@/lib/tasks";
import { useVoiceNote } from "@/lib/useVoiceNote";

// The quick buttons of the home screen open the form with one thing ready.
const MODES = { new: "New Task", speak: "Speak & Call", translate: "Translate Call", script: "Call Script", schedule: "Schedule Call" } as const;
const FIRST = "Choose who to call, what to ask and when. The AI writes the script, and you check it before anything happens.\n\n";
const REAL = `${FIRST}Then you can test the call, or let the AI ring the real number, now or at your time. It says that it is an AI calling for you. Real calls are paid from your wallet.`;
const ABOUT = `${FIRST}This is a test version. The AI does not ring real phones yet: a second AI, or you, plays the other person.\n\nThe time is saved in the plan. The call does not start by itself. Open the task and start it.`;
type Mode = keyof typeof MODES;

const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

export default function Outgoing() {
  const { mode: asked } = useLocalSearchParams<{ mode?: Mode }>();
  const mode = asked && MODES[asked] ? asked : "new";
  const title = MODES[mode];
  const [words, setWords] = useState("");
  const [questions, setQuestions] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [details, setDetails] = useState<Details>(() => ({ contact: "", phone: "", language: mode === "translate" ? "en" : null, when: mode === "schedule" ? inWords(soonest()) : "" }));
  const [busy, setBusy] = useState(false);
  const [real, setReal] = useState(false); // The AI can ring real phones.
  useEffect(() => { void getCalling().then(({ on }) => setReal(on)); }, []);
  const [problem, setProblem] = useState<Problem | null>(null);
  const voice = useVoiceNote((said) => setWords((was) => `${was} ${said}`.trim().slice(0, 500)));

  const { listen } = voice;
  const started = useRef(false);
  useEffect(() => {
    if (mode !== "speak" || started.current) return;
    started.current = true;
    listen();
  }, [mode, listen]);

  // A question that was typed but not added counts too.
  const last = draft.replace(/\s+/g, " ").trim();
  const request = writeRequest(words, last && !questions.includes(last) ? [...questions, last] : questions);
  const long = request.length > LONGEST_REQUEST;
  const change = (part: Partial<Details>) => setDetails((now) => ({ ...now, ...part }));

  async function next() {
    Keyboard.dismiss();
    setProblem(null);
    setBusy(true);
    try {
      const id = await addTask(request, { ...details, language: details.language ?? undefined });
      // The form is left behind, so going back does not make the same plan twice.
      router.replace({ pathname: "/assistant/task/[id]", params: { id } });
    } catch (error) {
      setProblem(explain(error));
      setBusy(false);
    }
  }

  const listening = voice.state === "listening";
  return (
    <Flow title={title} onBack={leave} side={<About title={title} text={real ? REAL : ABOUT} />} foot={<Forward text={busy ? "Writing the script" : "Next"} disabled={busy || voice.state !== "idle" || request.length < 3 || long} arrow={false} onPress={next} />}>
      <Steps names={TASK_STEPS} at={0} />
      <Who value={details} onChange={change} errors={problem?.fields ?? {}} />
      <Part icon="chat" title="What to ask">
        <Field label="About" placeholder="Dentist visit tomorrow after 5 PM" value={words} onChangeText={setWords} maxLength={LONGEST_REQUEST} multiline error={problem?.fields.request}
          hint={listening ? "Listening" : voice.state === "writing" ? "Writing it down" : undefined} editable={!busy && voice.state === "idle"} style={{ minHeight: 56 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={listening ? "Stop listening" : "Speak"} disabled={busy || voice.state === "writing"} onPress={listening ? voice.finish : voice.listen} style={[look.mic, listening && { backgroundColor: colors.primary }]}>
            <Icon name="mic" color={listening ? colors.white : colors.primary} />
          </Pressable>
        </Field>
        <Trouble problem={voice.problem} />
        <QuestionList value={questions} onChange={setQuestions} draft={draft} onDraft={setDraft} />
        <Notice text={long && "This is too long. Make it shorter."} />
      </Part>
      <When value={details} onChange={change} />
      <Speaks value={details} onChange={change} open={mode === "translate"} />
      {!real && <T size="small" color={colors.text2} style={{ textAlign: "center" }}>Test version: no real phone rings. You start the call yourself.</T>}
      <Notice text={problem?.message} />
    </Flow>
  );
}

const look = StyleSheet.create({
  mic: { alignSelf: "flex-end", width: 48, height: 48, margin: 4, borderRadius: 24, alignItems: "center", justifyContent: "center" },
});

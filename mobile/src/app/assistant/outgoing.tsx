import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, StyleSheet, View, type ScrollViewInstance } from "react-native";
import { Trouble } from "@/components/Assistant";
import { inWords, soonest, QuestionList, Speaks, TASK_STEPS, When, Who, type Details } from "@/components/CallDetails";
import { Flow, Part, Steps } from "@/components/Flow";
import { Icon, type IconName } from "@/components/Icon";
import { Forward } from "@/components/Intro";
import { Press } from "@/components/Motion";
import { colors, Field, Notice, Quiet, T } from "@/components/ui";
import { explain, type Problem } from "@/lib/api";
import { addTask, getCalling } from "@/lib/assistant";
import { LONGEST_REQUEST, writeRequest } from "@/lib/tasks";
import { useVoiceNote } from "@/lib/useVoiceNote";

// The quick buttons of the home screen open the form with one thing ready.
const MODES = { new: "Create Task", speak: "Speak & Call", translate: "Translate Call", script: "Call Script", schedule: "Schedule Call" } as const;
type Mode = keyof typeof MODES;

const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

export default function Outgoing() {
  const { mode: asked } = useLocalSearchParams<{ mode?: Mode }>();
  const mode = asked && MODES[asked] ? asked : "new";
  const title = MODES[mode];
  const [words, setWords] = useState("");
  const [questions, setQuestions] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [asking, setAsking] = useState(false); // The list of questions is open.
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

  const page = useRef<ScrollViewInstance>(null);
  /** The times open under the last card, so the page moves up to show them. */
  function changeTime(part: Partial<Details>) {
    if (part.when && !details.when) setTimeout(() => page.current?.scrollToEnd({ animated: true }), 120);
    change(part);
  }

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
    <Flow page={page} title={title} onBack={leave} foot={<Forward text={busy ? "Writing the script" : "Next"} disabled={busy || voice.state !== "idle" || request.length < 3 || long} onPress={next} />}>
      <Steps names={TASK_STEPS} at={0} />
      {mode === "new" && (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Way icon="out" title="Make a Call" text="AI will call for you" on />
          <Way icon="in" title="Handle Incoming Calls" text="Let AI manage your calls" onPress={() => router.push("/assistant/incoming")} />
        </View>
      )}
      <Who value={details} onChange={change} errors={problem?.fields ?? {}} />
      <Part icon="chat" title="What to ask" side={!asking && <Quiet text="Add questions" onPress={() => setAsking(true)} style={look.side} />}>
        <Field plain label="What to ask" placeholder="Book a dentist visit" value={words} onChangeText={setWords} maxLength={LONGEST_REQUEST} multiline error={problem?.fields.request}
          hint={listening ? "Listening" : voice.state === "writing" ? "Writing it down" : undefined} editable={!busy && voice.state === "idle"} style={{ minHeight: 56, paddingVertical: 15 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={listening ? "Stop listening" : "Speak"} disabled={busy || voice.state === "writing"} onPress={listening ? voice.finish : voice.listen} style={[look.mic, listening && { backgroundColor: colors.primary }]}>
            <Icon name="mic" color={listening ? colors.white : colors.primary} />
          </Pressable>
        </Field>
        <Trouble problem={voice.problem} />
        {asking && <QuestionList value={questions} onChange={setQuestions} draft={draft} onDraft={setDraft} />}
        <Notice text={long && "This is too long. Make it shorter."} />
      </Part>
      <When value={details} onChange={changeTime} />
      <Speaks value={details} onChange={change} open={mode === "translate"} />
      {!real && <T size="small" color={colors.text2} style={{ textAlign: "center" }}>Test version: no real phone rings. You start the call yourself.</T>}
      <Notice text={problem?.message} />
    </Flow>
  );
}

/** The two things the AI does. The first one is this page. */
const Way = ({ icon, title, text, on, onPress }: { icon: IconName; title: string; text: string; on?: boolean; onPress?: () => void }) => (
  <Press accessibilityRole="button" accessibilityLabel={`${title}. ${text}`} accessibilityState={{ selected: !!on }} disabled={on} onPress={onPress} style={[look.way, on && look.on]}>
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
      <Icon name={icon} size={28} />
      {on && <View style={look.tick}><Icon name="tick" size={14} color={colors.white} /></View>}
    </View>
    <View><T size="strong" maxFontSizeMultiplier={1.2} style={{ fontSize: 16, lineHeight: 21 }}>{title}</T><T size="small" maxFontSizeMultiplier={1.2} color={colors.text2} style={{ fontSize: 14, lineHeight: 19 }}>{text}</T></View>
  </Press>
);

const look = StyleSheet.create({
  way: { flex: 1, gap: 8, padding: 14, borderRadius: 20, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.card },
  on: { borderColor: colors.primary, backgroundColor: "#e3eefe" },
  tick: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary },
  side: { marginVertical: -10, paddingHorizontal: 0 },
  mic: { alignSelf: "flex-end", width: 48, height: 48, margin: 4, borderRadius: 24, alignItems: "center", justifyContent: "center" },
});

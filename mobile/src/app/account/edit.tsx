import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Choice } from "@/components/Assistant";
import { VoiceCards } from "@/components/ChooseVoice";
import { Flow } from "@/components/Flow";
import { Forward } from "@/components/Intro";
import { colors, Field, Notice, T, Waiting } from "@/components/ui";
import { explain, saveSettings, type Person, type Problem } from "@/lib/api";
import { useSession } from "@/lib/session";

const LANGUAGES = [["hi", "हिन्दी"], ["en", "English"]] as const;

export default function NameAndLanguage() {
  const { me } = useSession();
  // The form starts when the person is known, so it is never empty by mistake.
  return me ? <Form me={me} /> : <Flow title="Name, Voice & Language" onBack={() => router.back()} foot={null}><Waiting /></Flow>;
}

function Form({ me }: { me: Person }) {
  const { setMe } = useSession();
  const [name, setName] = useState(me.first_name);
  const [language, setLanguage] = useState(me.language);
  const [voice, setVoice] = useState(me.ai_voice ?? "female");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<Problem | null>(null);

  async function save() {
    setBusy(true);
    setNote("");
    setProblem(null);
    try {
      await saveSettings(name, language, voice);
      setMe({ ...me, first_name: name.trim(), language, ai_voice: voice });
      setNote("Saved.");
    } catch (error) {
      setProblem(explain(error));
    }
    setBusy(false);
  }
  return (
    <Flow title="Name, Voice & Language" onBack={() => (router.canGoBack() ? router.back() : router.replace("/profile"))} foot={<><Notice text={note || problem?.message} /><Forward text={busy ? "Please wait" : "Save"} arrow={false} disabled={busy} onPress={save} /></>}>
      <Field label="First name" hint="The AI says it is calling for you" value={name} onChangeText={(text) => { setNote(""); setName(text); }} maxLength={40} error={problem?.fields.name} />
      <View style={{ gap: 8 }}><T size="strong">Voice of your AI</T><VoiceCards value={voice} onChange={(value) => { setNote(""); setVoice(value); }} />
        <T size="small" color={colors.text2}>For calls in the app. A connected phone number keeps its own voice.</T></View>
      <Choice label="Language of your results" value={language} options={LANGUAGES} onChange={(value) => { setNote(""); setLanguage(value); }} />
      <T size="small" color={colors.text2}>Reports, minutes and leads are written in this language. The language the AI speaks is in AI Receptionist Settings and in each task.</T>
    </Flow>
  );
}

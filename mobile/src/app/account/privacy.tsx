import { router } from "expo-router";
import { useState } from "react";
import { Alert, Linking, View } from "react-native";
import { box, Flow } from "@/components/Flow";
import { Go } from "@/components/Leads";
import { Button, colors, Field, Notice, Quiet, Rule, T } from "@/components/ui";
import { deleteAccount, explain, SERVER, type Problem } from "@/lib/api";
import { askGoogle } from "@/lib/google";
import { deleteRecordings } from "@/lib/recordings";
import { useSession } from "@/lib/session";

const FACTS = [
  "Other users cannot see your calls.", "The AI always says that it is an AI. It never pays and never shares an OTP.",
  "Recordings of practice calls stay on this phone. Talks with the assistants are kept as words, not as sound.", "The list of calls on your SIM stays on this phone. If the AI answers your calls, our server is told who is ringing, for a few minutes.",
];

export default function PrivacyAndSecurity() {
  const { me, leave } = useSession();
  const [password, setPassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<Problem | null>(null);

  const page = (path: string) => void Linking.openURL(SERVER + path).catch(() => setNote("No browser was found."));
  const askRecordings = () =>
    Alert.alert("Delete all recordings?", "The sound of your practice calls is removed from this phone. The words and results stay.", [
      { text: "Keep them", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => { try { deleteRecordings(); setNote("The recordings are deleted."); } catch { setNote("They could not be deleted. Please try again."); } } },
    ]);
  async function remove() {
    setBusy(true);
    setProblem(null);
    try {
      const google = me?.google ? await askGoogle() : null;
      if (!me?.google || google) {
        await deleteAccount(google ? { google } : { password });
        deleteRecordings();
        leave("Your account and everything in it is deleted.");
      }
    } catch (error) {
      setProblem(explain(error));
    }
    setBusy(false);
  }

  return (
    <Flow title="Privacy & Security" onBack={() => (router.canGoBack() ? router.back() : router.replace("/profile"))} foot={null}>
      <View style={[box.card, { gap: 12 }]}>
        {FACTS.map((fact) => <View key={fact} style={{ flexDirection: "row", gap: 10 }}><T size="strong" color={colors.success}>✓</T><T style={{ flex: 1 }}>{fact}</T></View>)}
      </View>
      <View style={[box.card, { paddingVertical: 4 }]}>
        <Go icon="shield" text="Privacy Policy" detail="Opens our website" onPress={() => page("/privacy")} /><Rule />
        <Go icon="note" text="Terms of Service" detail="Opens our website" onPress={() => page("/terms")} /><Rule />
        <Go icon="mic" text="Delete my recordings" detail="Practice calls saved on this phone" onPress={askRecordings} />
      </View>
      <Notice text={note} />
      {me && (!deleting ? <Quiet text="Delete my account" color={colors.errorText} onPress={() => { setDeleting(true); setProblem(null); setNote(""); }} /> : (
        <View style={[box.card, { gap: 16 }]}>
          <T size="heading">Delete your account?</T>
          <T>This deletes your calls, results, and the recordings on this phone. It cannot be undone.</T>
          {me.google
            ? <><T>Choose your Google account again to show it is you.</T><Notice text={problem?.message} /></>
            : <Field label="Your password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" textContentType="password" error={problem?.fields.password ?? problem?.message} />}
          <Button text={busy ? "Please wait" : "Delete account"} color={colors.errorText} disabled={busy} onPress={remove} />
          <Quiet text="Keep my account" onPress={() => { setDeleting(false); setPassword(""); setProblem(null); }} />
        </View>
      ))}
    </Flow>
  );
}

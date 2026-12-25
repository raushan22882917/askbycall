import { useState } from "react";
import { Pressable, View } from "react-native";
import { Button, colors, Field, Notice, Page, Quiet, Rule, T, Waiting } from "@/components/ui";
import { deleteAccount, explain, logOut, saveSettings, type Problem } from "@/lib/api";
import { askGoogle } from "@/lib/google";
import { deleteRecordings } from "@/lib/recordings";
import { useSession } from "@/lib/session";

const LANGUAGES = [["hi", "हिन्दी"], ["en", "English"]] as const;

export default function Profile() {
  const { me, setMe, leave } = useSession();
  const [name, setName] = useState(me?.first_name ?? "");
  const [language, setLanguage] = useState(me?.language ?? "hi");
  const [password, setPassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<Problem | null>(null);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setNote("");
    setProblem(null);
    try {
      await work();
    } catch (error) {
      setProblem(explain(error));
    }
    setBusy(false);
  }

  async function remove() {
    const google = me?.google ? await askGoogle() : null;
    if (me?.google && !google) return;
    await deleteAccount(google ? { google } : { password });
    deleteRecordings();
    leave("Your account and everything in it is deleted.");
  }

  if (!me) return <Page bar><T size="title" style={{ marginTop: 12 }}>Profile</T><Waiting /></Page>;
  return (
    <Page bar>
      <T size="title" style={{ marginTop: 12 }}>Profile</T>
      <Field label="First name" hint="The AI says it is calling for you" value={name} onChangeText={setName} maxLength={40} error={problem?.fields.name} />
      <View accessibilityRole="radiogroup">
        <T size="strong">Language of your results</T>
        {LANGUAGES.map(([code, label]) => (
          <Pressable key={code} accessibilityRole="radio" accessibilityState={{ checked: language === code }} onPress={() => setLanguage(code)} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 }}>
            <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: language === code ? 7 : 2, borderColor: language === code ? colors.primary : colors.muted }} />
            <T>{label}</T>
          </Pressable>
        ))}
      </View>
      <Notice text={note || (!deleting && problem?.message)} />
      <Button text="Save" disabled={busy} onPress={() => run(async () => { await saveSettings(name, language); setMe({ ...me, first_name: name.trim(), language }); setNote("Saved."); })} />
      <Rule />
      <T color={colors.text2}>Logged in as {me.email}</T>
      <Button text="Log out" color={colors.bg2} on={colors.primary} disabled={busy} onPress={() => run(async () => { await logOut(); leave(); })} />
      {!deleting ? <Quiet text="Delete my account" color={colors.errorText} onPress={() => { setDeleting(true); setProblem(null); setNote(""); }} /> : (
        <View style={{ gap: 16, padding: 20, borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.card }}>
          <T size="heading">Delete your account?</T>
          <T>This deletes your calls, results, and the recordings on this phone. It cannot be undone.</T>
          {me.google
            ? <><T>Choose your Google account again to show it is you.</T><Notice text={problem?.message} /></>
            : <Field label="Your password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" textContentType="password" error={problem?.fields.password ?? problem?.message} />}
          <Button text="Delete account" color={colors.errorText} disabled={busy} onPress={() => run(remove)} />
          <Quiet text="Keep my account" onPress={() => { setDeleting(false); setPassword(""); setProblem(null); }} />
        </View>
      )}
    </Page>
  );
}

import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { FirstPage, Forward, soft } from "@/components/Intro";
import { colors, Field, Notice, Quiet, T } from "@/components/ui";
import { enter, explain, type Problem } from "@/lib/api";
import { useSession } from "@/lib/session";

export default function Enter() {
  const session = useSession();
  const { mode, email = "" } = useLocalSearchParams<{ mode?: string; email?: string }>();
  const [fresh, setFresh] = useState(mode !== "login");
  const [form, setForm] = useState({ name: "", email, password: "" });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const set = (key: keyof typeof form) => (value: string) => setForm((all) => ({ ...all, [key]: value }));

  async function send(password = form.password) {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      session.setMe(await enter(fresh, { ...form, password }));
    } catch (error) {
      setProblem(explain(error));
      setBusy(false);
    }
  }

  return (
    <FirstPage>
      <View style={{ alignItems: "center", gap: 4 }}>
        <T size="title" maxFontSizeMultiplier={1.3} style={{ textAlign: "center" }}>{fresh ? "Create your account" : "Welcome back"}</T>
        <T color={colors.muted} style={{ fontSize: 16, lineHeight: 22, textAlign: "center", maxWidth: 300 }}>{fresh ? "Your calls and results are saved here." : "Log in to see your calls and results."}</T>
      </View>
      <View style={{ gap: 16 }}>
        {fresh && (
          <Field label="First name" hint="The AI says it is calling for you" box={soft} error={problem?.fields.name} value={form.name} onChangeText={set("name")}
            autoCapitalize="words" autoComplete="given-name" textContentType="givenName" maxLength={40} />
        )}
        <Field label="Email" box={soft} error={problem?.fields.email} value={form.email} onChangeText={set("email")} keyboardType="email-address" autoCapitalize="none"
          autoCorrect={false} autoComplete="email" textContentType="username" />
        <Field label="Password" box={soft} hint={fresh ? "At least 10 characters" : undefined} error={problem?.fields.password} value={form.password} onChangeText={set("password")}
          secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} autoComplete={fresh ? "new-password" : "current-password"} textContentType={fresh ? "newPassword" : "password"}
          returnKeyType="go" onSubmitEditing={({ nativeEvent }) => send(nativeEvent.text) /* The form can be one letter behind here. */}>
          <Quiet text={show ? "Hide" : "Show"} label={show ? "Hide password" : "Show password"} onPress={() => setShow(!show)} style={{ paddingRight: 16 }} />
        </Field>
      </View>
      <View style={{ gap: 12 }}>
        <Notice text={problem?.message || (!problem && session.note)} />
        <Forward text={busy ? "Please wait" : fresh ? "Create account" : "Log in"} disabled={busy} onPress={() => send()} />
        <Quiet text={fresh ? "I already have an account" : "Create a new account"} disabled={busy} onPress={() => { setFresh(!fresh); setProblem(null); }} />
      </View>
    </FirstPage>
  );
}

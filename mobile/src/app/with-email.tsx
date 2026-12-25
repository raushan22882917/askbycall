import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Button, colors, Field, Logo, Notice, Page, Quiet, T } from "@/components/ui";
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
    <Page>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Logo />
        <Quiet text="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/welcome"))} style={{ paddingHorizontal: 0 }} />
      </View>
      <View style={{ gap: 8 }}>
        <T size="title">{fresh ? "Create your account" : "Welcome back"}</T>
        <T color={colors.text2}>{fresh ? "Your calls and results are saved here." : "Log in to see your calls and results."}</T>
      </View>
      {fresh && (
        <Field label="First name" hint="The AI says it is calling for you" error={problem?.fields.name} value={form.name} onChangeText={set("name")}
          autoCapitalize="words" autoComplete="given-name" textContentType="givenName" maxLength={40} />
      )}
      <Field label="Email" error={problem?.fields.email} value={form.email} onChangeText={set("email")} keyboardType="email-address" autoCapitalize="none"
        autoCorrect={false} autoComplete="email" textContentType="username" />
      <Field label="Password" hint={fresh ? "At least 10 characters" : undefined} error={problem?.fields.password} value={form.password} onChangeText={set("password")}
        secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} autoComplete={fresh ? "new-password" : "current-password"} textContentType={fresh ? "newPassword" : "password"}
        returnKeyType="go" onSubmitEditing={({ nativeEvent }) => send(nativeEvent.text) /* The form can be one letter behind here. */}>
        <Quiet text={show ? "Hide" : "Show"} label={show ? "Hide password" : "Show password"} onPress={() => setShow(!show)} style={{ paddingRight: 16 }} />
      </Field>
      <Notice text={problem?.message || (!problem && session.note)} />
      <Button text={busy ? "Please wait" : fresh ? "Create account" : "Log in"} disabled={busy} onPress={() => send()} />
      <Quiet text={fresh ? "I already have an account" : "Create a new account"} disabled={busy} onPress={() => { setFresh(!fresh); setProblem(null); }} />
    </Page>
  );
}

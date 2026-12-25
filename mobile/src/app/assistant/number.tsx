import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, Linking, View } from "react-native";
import { box, Flow, Part } from "@/components/Flow";
import { Forward } from "@/components/Intro";
import { Button, colors, Dot, Field, Notice, Quiet, T, Waiting } from "@/components/ui";
import { explain, type Problem } from "@/lib/api";
import { askForNumber, getReceptionist, leaveNumber, teachReceptionist, type MyLine, type Receptionist } from "@/lib/assistant";

const STEPS = [
  "Call this number from any phone and talk to your AI.",
  "On your own phone, open the call settings and find call forwarding.",
  "Under “when unanswered”, enter the number above. Your callers still dial your own number.",
];

/** Connect a real number and teach the AI. The website has the same page, with the same saved text. */
export default function YourNumber() {
  const [phone, setPhone] = useState<Receptionist | null>(null);
  const [text, setText] = useState({ knowledge: "", wishes: "" });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<Problem | null>(null);

  const load = useCallback(() => {
    getReceptionist().then((found) => { setPhone(found); setText({ knowledge: found.knowledge, wishes: found.wishes }); }).catch((error) => setProblem(explain(error)));
  }, []);
  useEffect(load, [load]);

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
  const change = (work: () => Promise<MyLine>) => run(async () => { const line = await work(); setPhone((now) => now && { ...now, line }); });
  const save = () => run(async () => { await teachReceptionist(text.knowledge, text.wishes); setPhone((now) => now && { ...now, ...text }); setNote("Saved. The next call uses this."); });
  const type = (part: Partial<typeof text>) => { setNote(""); setText((now) => ({ ...now, ...part })); };
  const askLeave = () =>
    Alert.alert("Disconnect this number?", "Your AI stops answering it. Switch off call forwarding on your phone first, or callers will reach an AI that does not know you.", [
      { text: "Keep it", style: "cancel" },
      { text: "Disconnect", style: "destructive", onPress: () => change(leaveNumber) },
    ]);
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/assistant/incoming"));

  const line = phone?.line;
  const changed = !!phone && (text.knowledge !== phone.knowledge || text.wishes !== phone.wishes);
  return (
    <Flow title="Your number" onBack={leave} foot={phone && <><Notice text={note || problem?.message} /><Forward text={busy ? "Please wait" : "Save"} onPress={save} disabled={busy || !changed} arrow={false} /></>}>
      {!line ? (problem ? <><Notice text={problem.message} /><Button text="Try again" onPress={() => { setProblem(null); load(); }} /></> : <Waiting />) : (
        <>
          <View style={[box.card, { gap: 14 }]}>
            {line.state === "ready" ? (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Dot color={colors.success} /><T size="strong">Connected</T></View>
                <T size="title" selectable>{line.number}</T>
                <Button text="Open in phone app" onPress={() => Linking.openURL(`tel:${line.number.replace(/[^\d+]/g, "")}`).catch(() => setNote("No phone app was found. Dial the number yourself."))} />
                {STEPS.map((step, i) => <View key={step} style={{ flexDirection: "row", gap: 10 }}><T size="strong" color={colors.primary}>{i + 1}</T><T style={{ flex: 1 }}>{step}</T></View>)}
                <T size="small" color={colors.text2}>Your phone company may charge for forwarded calls.</T>
                <Quiet text="Disconnect this number" color={colors.errorText} disabled={busy} onPress={askLeave} />
              </>
            ) : line.state === "asked" ? (
              <>
                <T size="heading">You asked for a number</T>
                <T>We check each request ourselves, because real calls cost money. You will see the number here. Until then, teach your AI below.</T>
                <Quiet text="Cancel the request" disabled={busy} onPress={() => change(leaveNumber)} />
              </>
            ) : (
              <>
                <T size="heading">Connect a number</T>
                <T>You get a number for your AI. Then you forward the calls you miss to it, and keep your own number.</T>
                <Button text="Ask for a number" disabled={busy} onPress={() => change(askForNumber)} />
              </>
            )}
          </View>
          <Part icon="note" title="Teach your AI">
            <Field label="What the AI should know" hint={`It answers callers from this and nothing else. Never write a password, OTP or bank detail. ${text.knowledge.length} of 6000`} placeholder={"Shop: Asha Tailors, near the bus stand\nOpen Monday to Saturday, 10 AM to 8 PM"} multiline value={text.knowledge} onChangeText={(knowledge) => type({ knowledge })} error={problem?.fields.knowledge} style={{ minHeight: 150 }} />
            <Field label="How the AI should handle calls" hint={`It always says it is an AI, and never promises, pays or shares an OTP. ${text.wishes.length} of 1500`} placeholder="Ask which dress it is about and the bill number" multiline value={text.wishes} onChangeText={(wishes) => type({ wishes })} error={problem?.fields.wishes} style={{ minHeight: 100 }} />
          </Part>
        </>
      )}
    </Flow>
  );
}

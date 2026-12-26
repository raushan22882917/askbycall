import { router } from "expo-router";
import { useState } from "react";
import { Linking, View } from "react-native";
import { AllowConnected } from "@/components/Allow";
import { box, Flow, Toggle } from "@/components/Flow";
import { Forward } from "@/components/Intro";
import { Button, colors, Notice, T, Waiting } from "@/components/ui";
import { getReceptionist, joinCall } from "@/lib/assistant";
import { explain } from "@/lib/api";
import { useFresh } from "@/lib/useFresh";

const STEPS = ["Answer the call on your phone as usual.", "Ask the other person if your AI may listen and take notes.", "Tap the button below, then tap Call in your phone app.", "When the AI speaks, tap Merge in your phone app. Now all three hear each other."];

/** The person adds their AI number to a call they are in. The phone app dials and merges, never this app. */
export default function Join() {
  const { found: phone, trouble, load } = useFresh(getReceptionist);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const ready = phone?.line.state === "ready";

  async function open() {
    setBusy(true);
    setNote("");
    try {
      const number = (await joinCall()).replace(/[^\d+]/g, "");
      await Linking.openURL(`tel:${number}`).catch(() => setNote("No phone app was found."));
      setAgreed(false); // The next call needs its own yes.
    } catch (error) {
      setNote(explain(error).message);
    }
    setBusy(false);
  }
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

  return (
    <Flow title="Add AI to a call" onBack={leave} foot={ready && <><Notice text={note} /><Forward text={busy ? "Please wait" : "Call your AI"} icon="call" arrow={false} disabled={busy || !agreed} onPress={open} /></>}>
      {!phone ? (trouble ? <><Notice text={trouble} /><Button text="Try again" onPress={() => void load()} /></> : <Waiting />) : !ready ? (
        <View style={[box.card, { gap: 14 }]}><T>Real calls are not open for your account yet.</T><Button text="Ask for real calls" onPress={() => router.push("/assistant/number")} /></View>
      ) : (
        <>
          {!(phone.line.state === "ready" && phone.line.shared) && <AllowConnected out="Go back" onOut={leave} />}
          <T color={colors.text2}>Your AI joins the call you are in, takes notes, and writes the minutes afterwards.</T>
          <View style={[box.card, { gap: 14 }]}>
            {STEPS.map((step, i) => <View key={step} style={{ flexDirection: "row", gap: 10 }}><T size="strong" color={colors.primary}>{i + 1}</T><T style={{ flex: 1 }}>{step}</T></View>)}
          </View>
          <View style={box.card}><Toggle text="I asked, and the other person said yes" on={agreed} onChange={setAgreed} /></View>
          <T size="small" color={colors.text2}>Your SIM must allow conference calls, and your phone company may charge for the second call. The AI hears both of you on one line, so its notes may mix up who said what.</T>
        </>
      )}
    </Flow>
  );
}

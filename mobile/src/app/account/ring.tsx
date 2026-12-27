import { router } from "expo-router";
import { useState } from "react";
import { Linking, View } from "react-native";
import { box, Flow, Toggle } from "@/components/Flow";
import { About, Pictures } from "@/components/Tiles";
import { Button, Notice } from "@/components/ui";
import { explain } from "@/lib/api";
import { letItRing } from "@/lib/ring";
import Ring from "../../../modules/ring";

const FACTS = [
  "After a call that your AI made alone, your phone rings within seconds.", "After a call that your AI answered on its own number, it can take 15 minutes or more. Android decides when apps may look.",
  "On a locked phone it never shows names or results.", "This is a call inside the app. It costs no phone minutes.",
];

/** Switches the ringing on or off for this phone. */
export default function RingMe() {
  const [on, setOn] = useState(!!Ring?.isOn());
  const [note, setNote] = useState("");
  const [blocked, setBlocked] = useState(false);
  async function change(want: boolean) {
    setNote("");
    setBlocked(false);
    if (!want) { Ring?.turnOff(); return setOn(false); }
    try {
      const rings = await letItRing();
      setOn(rings);
      setBlocked(!rings);
      if (rings && !Ring?.canFill()) Ring?.askFill();
    } catch (error) {
      setNote(explain(error).message);
    }
  }
  return (
    <Flow title="Ring Me When Done" onBack={() => (router.canGoBack() ? router.back() : router.replace("/profile"))} side={<About title="Ring Me When Done" text={FACTS.join("\n\n")} />} foot={null}>
      <View style={box.card}><Toggle text="Ring my phone" on={on} onChange={(want) => void change(want)} /></View>
      <Notice text={blocked ? "Notifications are off for AskByCall. Allow them in your phone’s settings." : note} />
      {blocked && <Button text="Open settings" onPress={() => void Linking.openSettings()} />}
      <View style={box.card}><Pictures steps items={[["robot", "AI finishes"], ["bell", "Phone rings"], ["note", "See the result"]]} /></View>
    </Flow>
  );
}

import { router } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { box, Flow } from "@/components/Flow";
import { Icon } from "@/components/Icon";
import { Forward } from "@/components/Intro";
import { Button, colors, Notice, Rule, T } from "@/components/ui";
import { SERVER } from "@/lib/api";
import { setTour } from "@/lib/tour";

const ANSWERS = [
  ["missed", "The AI did not answer a call", "Open My Calls and switch “Forward my calls to AI” off and on again. Choose the SIM that people call. Your wallet needs credit, and your phone needs internet."],
  ["call", "Can the AI call a shop for me?", "Yes, between 9 AM and 9 PM, when your wallet has credit. You can also practice first and play the other person."],
  ["plus", "Add the AI to my call", "Save your number in My SIM, and ask the other person first. Then open AI Receptionist, tap Add AI to a call, and merge the two calls."],
  ["lock", "Who hears what I teach?", "Everyone hears notes marked Everyone. Trusted contacts also hear notes marked for them. The AI never says notes marked Private or Ask me first."],
  ["mic", "The AI did not hear me", "Allow the microphone for AskByCall in your phone’s settings, or type your answer."],
  ["info", "The report has a mistake", "The AI can mishear a name, day or price. Open the call and read the words."],
] as const;

export default function Help() {
  const [open, setOpen] = useState(-1);
  const [note, setNote] = useState("");
  return (
    <Flow title="Help & Support" onBack={() => (router.canGoBack() ? router.back() : router.replace("/profile"))}
      foot={<><Notice text={note} /><Forward text="Contact us" icon="chat" arrow={false} onPress={() => void Linking.openURL(`${SERVER}/privacy#contact`).catch(() => setNote("No browser was found."))} /></>}>
      <View style={[box.card, { paddingVertical: 4 }]}>
        {ANSWERS.map(([icon, question, answer], i) => (
          <View key={question}>
            {i > 0 && <Rule color={colors.bg2} />}
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open === i }} onPress={() => setOpen(open === i ? -1 : i)} style={{ minHeight: 56, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Icon name={icon} size={22} />
              <T size="strong" style={{ flex: 1 }}>{question}</T>
              <View style={{ transform: [{ rotate: open === i ? "-90deg" : "90deg" }] }}><Icon name="chevron" size={18} color={colors.text2} /></View>
            </Pressable>
            {open === i && <T style={{ paddingBottom: 16 }}>{answer}</T>}
          </View>
        ))}
      </View>
      <Button text="Take the app tour" color={colors.bg2} on={colors.primary} onPress={() => { if (router.canDismiss()) router.dismissAll(); router.navigate("/"); setTour("on"); }} />
    </Flow>
  );
}

import { router } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { box, Flow } from "@/components/Flow";
import { Icon } from "@/components/Icon";
import { Forward } from "@/components/Intro";
import { colors, Notice, Rule, T } from "@/components/ui";
import { SERVER } from "@/lib/api";

const ANSWERS = [
  ["Someone called me, but the AI did not answer", "Open My Calls and tap Connect again. Your phone must say that call forwarding is on. Your phone also needs internet at that moment. Choose the SIM that people call. The phone network can sometimes lose a forwarded call."],
  ["Can the AI call a shop or clinic for me?", "Not on a real phone yet. In a task you play the other person, so you can see how the AI asks and what it reports."],
  ["Can the AI join a call I am in?", "Yes, if real calls are open for your account. Ask the other person first. Then open AI Receptionist, Add AI to a call, and merge the two calls in your phone app."],
  ["Who can hear what I teach my AI?", "Only what you approve is used. Everyone hears notes marked Everyone. Trusted contacts also hear notes marked for them. The AI never says notes marked Private or Ask me first."],
  ["The AI did not hear me", "Allow the microphone for AskByCall in your phone’s settings, and speak close to the phone. You can also type your answer during a call."],
  ["The report has a mistake", "The AI can mishear a name, day or price. Open the call and read the words before you act on it."],
] as const;

export default function Help() {
  const [open, setOpen] = useState(-1);
  const [note, setNote] = useState("");
  return (
    <Flow title="Help & Support" onBack={() => (router.canGoBack() ? router.back() : router.replace("/profile"))}
      foot={<><Notice text={note} /><Forward text="Contact us" icon="chat" arrow={false} onPress={() => void Linking.openURL(`${SERVER}/privacy#contact`).catch(() => setNote("No browser was found."))} /></>}>
      <View style={[box.card, { paddingVertical: 4 }]}>
        {ANSWERS.map(([question, answer], i) => (
          <View key={question}>
            {i > 0 && <Rule color={colors.bg2} />}
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open === i }} onPress={() => setOpen(open === i ? -1 : i)} style={{ minHeight: 56, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 12 }}>
              <T size="strong" style={{ flex: 1 }}>{question}</T>
              <View style={{ transform: [{ rotate: open === i ? "-90deg" : "90deg" }] }}><Icon name="chevron" size={18} color={colors.text2} /></View>
            </Pressable>
            {open === i && <T style={{ paddingBottom: 16 }}>{answer}</T>}
          </View>
        ))}
      </View>
      <T size="small" color={colors.text2}>Contact us opens our website, where you find our email address.</T>
    </Flow>
  );
}

import { useState } from "react";
import { Alert, Linking, View } from "react-native";
import { dialLink, forwardingCodes } from "@/lib/forwarding";
import SimCalls from "../../modules/simcalls";
import { box } from "./Flow";
import { Icon, type IconName } from "./Icon";
import { Forward } from "./Intro";
import { Button, colors, Notice, Quiet, T } from "./ui";

const WHEN: [IconName, string][] = [["minus", "You decline the call"], ["missed", "You do not answer"], ["ban", "Your phone is off or has no signal"]];
const NEXT = {
  on: "Press the call button in your phone app. If you have two SIMs, choose the one people call. Your phone must say that it worked. Then tap Check.",
  check: "Press the call button in your phone app, with the same SIM. It is on if the answer shows the AI’s number.",
  off: "Press the call button in your phone app, with the same SIM. After that, missed calls no longer go to your AI.",
};

/** Calls to the person's own number reach the AI when they do not take them. The app only fills in the code, the person presses call. */
export function ForwardCalls({ number }: { number: string }) {
  const [did, setDid] = useState<keyof typeof NEXT | null>(null);
  const [trouble, setTrouble] = useState("");
  const codes = forwardingCodes(number);
  if (!codes) return null;

  const dial = (what: keyof typeof NEXT) => {
    setTrouble("");
    setDid(what);
    if (what === "off") SimCalls?.setStraight(false); // Without forwarding, declined callers would hear nothing.
    Linking.openURL(dialLink(codes[what])).catch(() => { setDid(null); setTrouble(`No phone app was found. Dial this yourself: ${codes[what]}`); });
  };
  const askOn = () =>
    Alert.alert("Let AI answer your calls?", "Your phone app opens with a code already typed. When you press call, your phone company sends the calls you do not take to your AI. This replaces voicemail or other forwarding for those calls. They may charge for it.", [
      { text: "Not now", style: "cancel" }, { text: "Open phone app", onPress: () => dial("on") },
    ]);

  return (
    <View style={[box.card, { gap: 14 }]}>
      <View style={{ gap: 4 }}><T size="heading">Let AI answer my calls</T><T color={colors.text2}>People call your own number, as always. Your phone rings first. The AI takes the call when:</T></View>
      {WHEN.map(([icon, text]) => <View key={text} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Icon name={icon} size={20} /><T style={{ flex: 1 }}>{text}</T></View>)}
      <Forward text="Turn on" icon="call" arrow={false} onPress={askOn} />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button text="Check" label="Check if it is on" color={colors.bg2} on={colors.primary} style={{ flex: 1 }} onPress={() => dial("check")} />
        <Button text="Turn off" color={colors.bg2} on={colors.errorText} style={{ flex: 1 }} onPress={() => dial("off")} />
      </View>
      <Notice text={trouble || (did && NEXT[did])} />
      {did === "on" && <Quiet text="Send the code again" onPress={() => dial("on")} />}
      <T size="small" color={colors.text2}>To test it, call your number from another phone and do not answer. The phone network can sometimes lose a forwarded call.</T>
    </View>
  );
}

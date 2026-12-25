import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Linking, Platform, Pressable, View } from "react-native";
import { Choice } from "@/components/Assistant";
import { box, Flow } from "@/components/Flow";
import { Forward } from "@/components/Intro";
import { Button, colors, Field, Notice, T, Waiting } from "@/components/ui";
import { explain } from "@/lib/api";
import { getReceptionist, recentEnd, saveStatus, type Receptionist } from "@/lib/assistant";

const READY = [["Not available", "I cannot talk now"], ["In a meeting", "I am in a meeting"], ["Driving", "I am driving"], ["Sleeping", "I am sleeping"]] as const;
const TIMES = [["60", "1 hour"], ["180", "3 hours"], ["480", "8 hours"], ["", "Until I change it"]] as const;
const FREE = "", OWN = "own";

/** What the AI tells callers right now. */
export default function RightNow() {
  const [phone, setPhone] = useState<Receptionist | null>(null);
  const [choice, setChoice] = useState<string>(FREE);
  const [own, setOwn] = useState("");
  const [time, setTime] = useState<(typeof TIMES)[number][0]>("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(() => {
    getReceptionist().then((found) => {
      const text = found.status?.text ?? "";
      const ready = !text || READY.some(([key]) => key === text);
      setPhone(found);
      setChoice(ready ? text : OWN);
      if (!ready) setOwn(text);
    }).catch((error) => setNote(explain(error).message));
  }, []);
  useEffect(load, [load]);

  async function save() {
    const text = choice === OWN ? own.trim() : choice;
    if (choice === OWN && !text) return setNote("Write what the AI should tell callers.");
    setBusy(true);
    setNote("");
    try {
      const status = await saveStatus(text, text && time ? Number(time) : null);
      setPhone((now) => now && { ...now, status });
      setNote(status ? `Saved. Callers hear this ${recentEnd(status)}.` : "Saved. The AI takes messages as usual.");
    } catch (error) {
      setNote(explain(error).message);
    }
    setBusy(false);
  }
  const pick = (key: string) => { setNote(""); setChoice(key); };
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

  return (
    <Flow title="Right now" onBack={leave} foot={phone && <><Notice text={note} /><Forward text={busy ? "Checking" : "Save"} onPress={save} disabled={busy} arrow={false} /></>}>
      {!phone ? (note ? <><Notice text={note} /><Button text="Try again" onPress={() => { setNote(""); load(); }} /></> : <Waiting />) : (
        <>
          <T color={colors.text2}>When someone calls your AI’s number, it says this first and then takes a message.</T>
          <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
            {[[FREE, "Nothing special", "It only takes a message"], ...READY, [OWN, "My own words", "Tell callers something else"]].map(([key, title, text]) => {
              const on = choice === key;
              return (
                <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={title} onPress={() => pick(key)} style={({ pressed }) => [box.card, { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderWidth: 1.5, borderColor: on ? colors.primary : "transparent" }, pressed && { opacity: 0.8 }]}>
                  <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: on ? 7 : 2, borderColor: on ? colors.primary : colors.muted }} />
                  <View style={{ flex: 1 }}><T size="strong">{title}</T>{key !== title && <T size="small" color={colors.text2}>{text ?? title}</T>}</View>
                </Pressable>
              );
            })}
          </View>
          {choice === OWN && <Field label="Tell callers" hint="Never write a password or OTP. The AI always says it is an AI" placeholder="I am at a wedding today. For orders, please call after 7 PM" multiline maxLength={200} value={own} onChangeText={(text) => { setNote(""); setOwn(text); }} />}
          {choice !== FREE && <Choice label="For how long" value={time} options={TIMES} onChange={(value) => { setNote(""); setTime(value); }} />}
          <View style={[box.card, { gap: 12 }]}>
            <T size="heading">Calls to your own number</T>
            <T>{phone.line.state === "ready" ? `The AI answers ${phone.line.number}. To let it answer calls to your own number too, forward them to that number in your phone’s call settings.` : "The AI needs a number before it can answer real calls."}</T>
            {phone.line.state !== "ready" ? <Button text="Connect a number" color={colors.bg2} on={colors.primary} onPress={() => router.push("/assistant/number")} />
              : Platform.OS === "android" && <Button text="Open call settings" color={colors.bg2} on={colors.primary} onPress={() => Linking.sendIntent("android.telecom.action.SHOW_CALL_SETTINGS").catch(() => setNote("Open your phone app, then Settings, then Call forwarding."))} />}
          </View>
        </>
      )}
    </Flow>
  );
}

import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, PermissionsAndroid, View } from "react-native";
import { Choice } from "@/components/Assistant";
import { box, Flow, Toggle } from "@/components/Flow";
import type { IconName } from "@/components/Icon";
import { Forward } from "@/components/Intro";
import { About, Picks } from "@/components/Tiles";
import { Button, colors, Field, Notice, T, Waiting } from "@/components/ui";
import { explain } from "@/lib/api";
import { getReceptionist, recentEnd, saveStatus, type Receptionist } from "@/lib/assistant";
import { busyEnd } from "@/lib/simcalls";
import { letItTell } from "@/lib/watch";
import SimCalls from "../../../modules/simcalls";

const READY = [["Busy", "minus"], ["Not available", "missed"], ["In a meeting", "people"], ["Driving", "car"], ["Sleeping", "moon"]] as const;
const TIMES = [["60", "1 hour"], ["180", "3 hours"], ["480", "8 hours"], ["", "Until I change it"]] as const;
const FREE = "", OWN = "own";
const CARDS: [string, IconName, string, string?][] = [[FREE, "chat", "Only take a message"], ...READY.map(([key, icon]) => [key, icon, key] as [string, IconName, string]), [OWN, "edit", "My own words"]];

/** What the AI tells callers right now. */
export default function RightNow() {
  const [phone, setPhone] = useState<Receptionist | null>(null);
  const [choice, setChoice] = useState<string>(FREE);
  const [own, setOwn] = useState("");
  const [time, setTime] = useState<(typeof TIMES)[number][0]>("");
  const [straight, setStraight] = useState(() => !!SimCalls?.isOn() && SimCalls.isStraight());
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(() => {
    getReceptionist().then((found) => {
      const text = found.status?.text ?? "";
      const ready = !text || READY.some(([key]) => key === text);
      setPhone(found);
      SimCalls?.setBusyUntil(busyEnd(found.status));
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
      SimCalls?.setBusyUntil(busyEnd(status));
      setNote(status ? `Saved. ${straight && ready ? "Your phone does not ring, and your AI tells callers this" : "Callers hear this"} ${recentEnd(status)}.` : "Saved. The AI takes messages as usual.");
    } catch (error) {
      setNote(explain(error).message);
    }
    setBusy(false);
  }
  const ready = phone?.line.state === "ready";
  function turn(wanted: boolean) {
    setNote("");
    if (!wanted) {
      SimCalls?.setStraight(false);
      return setStraight(false);
    }
    Alert.alert("Is call forwarding on?", "Your phone will decline every call while you are busy, and your phone company sends it to your AI. If forwarding is off, callers are only cut off. The My Calls page in Profile shows if you connected it.", [
      { text: "Cancel", style: "cancel" }, { text: "Set it up", onPress: () => router.push("/assistant/number") }, { text: "Yes, it is on", onPress: () => void sendAll() },
    ]);
  }
  async function sendAll() {
    if (!SimCalls?.isOn() && !(await SimCalls?.turnOn().catch(() => false))) return setNote("Choose AskByCall as the caller ID app, so it can send your calls to your AI.");
    if (phone?.line.state === "ready" && phone.line.shared) {
      const missing = await letItTell().catch((error) => explain(error).message);
      if (missing) return setNote(missing);
    }
    // Android hides calls from saved contacts until this is allowed.
    const contacts = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_CONTACTS).catch(() => "denied");
    SimCalls?.setStraight(true);
    setStraight(true);
    setNote(contacts === "granted" ? "All calls go to your AI while you are busy. Now tap Save." : "Calls go to your AI while you are busy, but saved contacts still ring, because contacts are not allowed. Now tap Save.");
  }
  const pick = (key: string) => { setNote(""); setChoice(key); };
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

  return (
    <Flow title="What Callers Hear" side={<About title="What callers hear" text="When your AI answers a call for you, it says this first and then takes a message." />} onBack={leave} foot={phone && <><Notice text={note} /><Forward text={busy ? "Checking" : "Save"} onPress={save} disabled={busy} arrow={false} /></>}>
      {!phone ? (note ? <><Notice text={note} /><Button text="Try again" onPress={() => { setNote(""); load(); }} /></> : <Waiting />) : (
        <>
          <Picks across={3} label="What callers hear" value={choice} options={CARDS} onChange={pick} />
          {choice === OWN && <Field label="Tell callers" hint="Never write a password or OTP" placeholder="I am at a wedding today. For orders, please call after 7 PM" multiline maxLength={200} value={own} onChangeText={(text) => { setNote(""); setOwn(text); }} />}
          {choice !== FREE && <Choice label="For how long" value={time} options={TIMES} onChange={(value) => { setNote(""); setTime(value); }} />}
          {ready && !!SimCalls?.isPossible() && choice !== FREE && (
            <View style={[box.card, { gap: 8 }]}>
              <Toggle text="Send every call straight to my AI" on={straight} onChange={turn} />
              <T size="small" color={colors.text2}>Your phone does not ring until the time ends.</T>
            </View>
          )}
        </>
      )}
    </Flow>
  );
}

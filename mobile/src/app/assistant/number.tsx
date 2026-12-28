import { File } from "expo-file-system";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert } from "react-native";
import { AllowConnected } from "@/components/Allow";
import { Flow, Part } from "@/components/Flow";
import { ForwardSwitch } from "@/components/ForwardSwitch";
import { Forward } from "@/components/Intro";
import { About } from "@/components/Tiles";
import { Button, colors, Field, Notice, Quiet, Waiting } from "@/components/ui";
import SimCalls from "../../../modules/simcalls";
import { explain, Problem } from "@/lib/api";
import { getReceptionist, leaveNumber, readPaper, teachReceptionist, type MyLine, type Receptionist } from "@/lib/assistant";
import { MOST_KNOWLEDGE, MOST_WISHES, room } from "@/lib/room";

const ABOUT = "People call your own number, as always. Your phone rings first. The AI takes the call when you decline it or do not answer.\n\nThis replaces voicemail for those calls, and your phone company may charge for forwarded calls.";
const SHARED = "When someone calls, your phone tells our server who is ringing, so the AI knows that the call is yours. We keep that scrambled, for a few minutes.\n\nIf your phone is off, has no internet, or the caller hides their number, the AI cannot know that the call is for you. It then takes no message.";

/** Connect a real number and teach the AI. */
export default function YourNumber() {
  const [phone, setPhone] = useState<Receptionist | null>(null);
  const [text, setText] = useState({ knowledge: "", wishes: "" });
  const [busy, setBusy] = useState(false);
  const [later, setLater] = useState(false);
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
  const read = async () => {
    const picked = await File.pickFileAsync({ mimeTypes: ["image/jpeg", "image/png", "application/pdf"] }).catch(() => null);
    if (!picked || picked.canceled) return;
    await run(async () => {
      if (picked.result.size > 4 * 1024 * 1024) throw new Problem("Please choose a file of up to 4 MB.");
      setNote("Reading the file");
      const found = await readPaper(await picked.result.base64());
      setText((now) => ({ ...now, knowledge: [now.knowledge.trim(), found.text].filter(Boolean).join("\n") }));
      setNote(found.left_out ? "Added to the box. Some lines were left out, because they were too long or had a code or password. Check it, then save." : "Added to the box. Check the prices and days, then save.");
    });
  };
  const type = (part: Partial<typeof text>) => { setNote(""); setText((now) => ({ ...now, ...part })); };
  const askLeave = () =>
    Alert.alert("Stop real calls?", "First switch off “Forward my calls to AI”, or your callers will reach an AI that does not know you.", [
      { text: "Keep it", style: "cancel" },
      { text: "Stop", style: "destructive", onPress: () => { SimCalls?.setStraight(false); void change(leaveNumber); } },
    ]);
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/assistant/incoming"));

  const line = phone?.line;
  const changed = !!phone && (text.knowledge !== phone.knowledge || text.wishes !== phone.wishes);
  return (
    <Flow title="My Calls" side={line?.state === "ready" && <About title="How it works" text={line.shared ? `${ABOUT}\n\n${SHARED}` : ABOUT} />} onBack={leave} foot={phone && <><Notice text={note || problem?.message} /><Forward text={busy ? "Please wait" : "Save"} onPress={save} disabled={busy || !changed} arrow={false} /></>}>
      {!line ? (problem ? <><Notice text={problem.message} /><Button text="Try again" onPress={() => { setProblem(null); load(); }} /></> : <Waiting />) : (
        <>
          {/* This page can still be opened without them, so the number can always be disconnected. */}
          {line.state === "ready" && !line.shared && !later && <AllowConnected out="Not now" onOut={() => setLater(true)} />}
          <ForwardSwitch more line={line} onLine={(next) => setPhone((now) => now && { ...now, line: next })} />
          {line.state === "asked" && <Quiet text="Stop waiting for a number" disabled={busy} onPress={() => change(leaveNumber)} />}
          {line.state === "ready" && !line.shared && <Quiet text="Stop real calls" color={colors.errorText} disabled={busy} onPress={askLeave} />}
          <Part icon="note" title="What the AI knows">
            <Button text={busy ? "Please wait" : "Add a photo or PDF"} disabled={busy} onPress={read} color={colors.bg2} on={colors.primary} />
            <Field label="Tell callers" hint={`No password, OTP or bank detail. ${room(text.knowledge, MOST_KNOWLEDGE)}`} placeholder={"Shop: Asha Tailors, near the bus stand\nOpen Monday to Saturday, 10 AM to 8 PM"} multiline value={text.knowledge} onChangeText={(knowledge) => type({ knowledge })} error={problem?.fields.knowledge} style={{ minHeight: 150 }} />
            <Field label="How to handle calls" hint={room(text.wishes, MOST_WISHES)} placeholder="Ask which dress it is about and the bill number" multiline value={text.wishes} onChangeText={(wishes) => type({ wishes })} error={problem?.fields.wishes} style={{ minHeight: 100 }} />
          </Part>
        </>
      )}
    </Flow>
  );
}

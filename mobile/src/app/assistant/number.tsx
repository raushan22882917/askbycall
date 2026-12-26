import { File } from "expo-file-system";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { AllowConnected } from "@/components/Allow";
import { box, Flow, Part } from "@/components/Flow";
import { ConnectCalls } from "@/components/ConnectCalls";
import { Forward } from "@/components/Intro";
import { Button, colors, Dot, Field, Notice, Quiet, T, Waiting } from "@/components/ui";
import SimCalls from "../../../modules/simcalls";
import { explain, Problem } from "@/lib/api";
import { askForNumber, getReceptionist, leaveNumber, readPaper, teachReceptionist, type MyLine, type Receptionist } from "@/lib/assistant";

/** Connect a real number and teach the AI. The website has the same page, with the same saved text. */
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
    Alert.alert("Stop real calls?", "First tap Turn off below, or your callers will reach an AI that does not know you.", [
      { text: "Keep it", style: "cancel" },
      { text: "Stop", style: "destructive", onPress: () => { SimCalls?.setStraight(false); void change(leaveNumber); } },
    ]);
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/assistant/incoming"));

  const line = phone?.line;
  const changed = !!phone && (text.knowledge !== phone.knowledge || text.wishes !== phone.wishes);
  return (
    <Flow title="Your calls" onBack={leave} foot={phone && <><Notice text={note || problem?.message} /><Forward text={busy ? "Please wait" : "Save"} onPress={save} disabled={busy || !changed} arrow={false} /></>}>
      {!line ? (problem ? <><Notice text={problem.message} /><Button text="Try again" onPress={() => { setProblem(null); load(); }} /></> : <Waiting />) : (
        <>
          {/* This page can still be opened without them, so the number can always be disconnected. */}
          {line.state === "ready" && !line.shared && !later && <AllowConnected out="Not now" onOut={() => setLater(true)} />}
          <View style={[box.card, { gap: 14 }]}>
            {line.state === "ready" ? (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Dot color={colors.success} /><T size="strong">Your AI is ready for calls</T></View>
                <T color={colors.text2}>You need no new number. People call your own number, as always, and the calls you do not take go to your AI.</T>
                {!line.shared && <Quiet text="Stop real calls" color={colors.errorText} disabled={busy} onPress={askLeave} />}
              </>
            ) : line.state === "asked" ? (
              <>
                <T size="heading">We are checking your request</T>
                <T>We check each request ourselves, because real calls cost money. Until then, teach your AI below.</T>
                <Quiet text="Cancel the request" disabled={busy} onPress={() => change(leaveNumber)} />
              </>
            ) : (
              <>
                <T size="heading">Ask for real calls</T>
                <T>People still call your own number, and your AI takes the calls you do not answer.</T>
                <Button text="Ask" disabled={busy} onPress={() => change(askForNumber)} />
              </>
            )}
          </View>
          {line.state === "ready" && <ConnectCalls number={line.number} shared={!!line.shared} />}
          <View style={[box.card, { gap: 12 }]}>
            <T size="heading">Knowledge Base</T>
            <T color={colors.text2}>Talk, type or add a file. You choose who may hear each note.</T>
            <Button text="Open Knowledge Base" onPress={() => router.push("/assistant/knowledge")} />
          </View>
          <Part icon="note" title="Longer text for every caller">
            <Button text={busy ? "Please wait" : "Read a price list or menu"} disabled={busy} onPress={read} color={colors.bg2} on={colors.primary} />
            <T size="small" color={colors.text2}>A photo or PDF, up to 4 MB. Sarvam reads it, and we do not keep the file.</T>
            <Field label="What the AI should know" hint={`It answers callers from this and nothing else. Never write a password, OTP or bank detail. ${text.knowledge.length} of 6000`} placeholder={"Shop: Asha Tailors, near the bus stand\nOpen Monday to Saturday, 10 AM to 8 PM"} multiline value={text.knowledge} onChangeText={(knowledge) => type({ knowledge })} error={problem?.fields.knowledge} style={{ minHeight: 150 }} />
            <Field label="How the AI should handle calls" hint={`It always says it is an AI, and never promises, pays or shares an OTP. ${text.wishes.length} of 1500`} placeholder="Ask which dress it is about and the bill number" multiline value={text.wishes} onChangeText={(wishes) => type({ wishes })} error={problem?.fields.wishes} style={{ minHeight: 100 }} />
          </Part>
        </>
      )}
    </Flow>
  );
}

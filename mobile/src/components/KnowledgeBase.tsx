import { File } from "expo-file-system";
import { useCallback, useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { explain, Problem } from "@/lib/api";
import { readPaper, recently } from "@/lib/assistant";
import { addContact, addKnowledge, CATEGORIES, deleteContact, deleteFact, getKnowledge, MEANS, PERMISSIONS, saveFact, type Fact, type Knowledge } from "@/lib/knowledge";
import { useVoiceNote } from "@/lib/useVoiceNote";
import SimCalls from "../../modules/simcalls";
import { Choice } from "./Assistant";
import { CalendarLink } from "./CalendarLink";
import { box } from "./Flow";
import { Icon } from "./Icon";
import { Press } from "./Motion";
import { Button, colors, Field, Notice, Quiet, T, Waiting } from "./ui";

const MOST_FILE = 4 * 1024 * 1024;
const FILES = ["application/pdf", "text/plain", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "image/jpeg", "image/png"];
const FROM = { voice: "You said it", text: "You typed it", document: "From a document" };

/** Talk, type or add a file. The AI sorts it into six categories, and the person approves each note before it is used in a call. */
export function KnowledgeBase({ onChange }: { onChange?: (all: Knowledge) => void }) {
  const [all, setAll] = useState<Knowledge | null>(null);
  const [typing, setTyping] = useState(false);
  const [words, setWords] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");

  const keep = useCallback((found: Knowledge) => { setAll(found); onChange?.(found); }, [onChange]);
  const load = useCallback(() => { getKnowledge().then(keep).catch((error) => setNote(explain(error).message)); }, [keep]);
  useEffect(load, [load]);

  /** True when it worked. */
  async function run(what: string, work: () => Promise<Knowledge>) {
    setBusy(what);
    setNote("");
    try {
      const found = await work();
      keep(found);
      if (found.left_out) setNote("Some parts were left out, because they were not clear or had a code or password.");
      return true;
    } catch (error) {
      setNote(explain(error).message);
      return false;
    } finally {
      setBusy("");
    }
  }
  const voice = useVoiceNote((said) => void run("Sorting", () => addKnowledge(said, "voice")));
  const type = async () => { if (await run("Sorting", () => addKnowledge(words, "text"))) { setWords(""); setTyping(false); } };
  async function upload() {
    const picked = await File.pickFileAsync({ mimeTypes: FILES }).catch(() => null);
    if (!picked || picked.canceled) return;
    await run("Reading", async () => {
      if (picked.result.size > MOST_FILE) throw new Problem("Please choose a file of up to 4 MB.");
      return addKnowledge((await readPaper(await picked.result.base64())).text, "document");
    });
  }
  async function choose() {
    const person = await SimCalls?.pickContact().catch(() => null);
    if (person) await run("Saving", () => addContact(person.name, person.phone));
  }
  const save = async (fact: Fact, approved: boolean) => { if (await run("Saving", () => saveFact(fact, approved))) setOpen(null); };
  const remove = (fact: Fact) => Alert.alert("Delete this note?", fact.content, [{ text: "Keep it", style: "cancel" }, { text: "Delete", style: "destructive", onPress: () => void run("Deleting", () => deleteFact(fact.id)) }]);

  if (!all) return note ? <><Notice text={note} /><Button text="Try again" onPress={() => { setNote(""); load(); }} /></> : <Waiting />;
  const waiting = all.facts.filter(({ verification }) => verification === "pending");
  const rejected = all.facts.filter(({ verification }) => verification === "rejected");
  const listening = voice.state === "listening", blocked = !!busy || voice.state !== "idle";
  return (
    <View style={{ gap: 20 }}>
      <View style={[box.card, { gap: 12 }]}>
        <Button text={listening ? "Stop, I am done" : voice.state === "writing" ? "Writing it down" : busy || "Talk to AI"} disabled={!!busy || voice.state === "writing"} onPress={() => (listening ? voice.finish() : void voice.listen())} />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button text="Type" color={colors.bg2} on={colors.primary} disabled={blocked} style={{ flex: 1 }} onPress={() => setTyping(!typing)} />
          <Button text="Add a file" color={colors.bg2} on={colors.primary} disabled={blocked} style={{ flex: 1 }} onPress={() => void upload()} />
        </View>
        {typing && (
          <>
            <Field label="Tell your AI" multiline maxLength={6000} value={words} onChangeText={setWords} placeholder={"I am free after 6 PM\nBlouse stitching starts at 450 rupees"} style={{ minHeight: 110 }} />
            <Button text={busy || "Add"} disabled={blocked || !words.trim()} onPress={() => void type()} />
          </>
        )}
        <T size="small" color={colors.text2}>{listening ? "Listening. Say it in your own words, up to 30 seconds at a time." : "Files: PDF, DOCX, TXT or a photo, up to 4 MB. We do not keep the file. Never add a password, OTP or bank detail."}</T>
        <Notice text={note || voice.problem?.message} />
      </View>

      {waiting.length > 0 && (
        <View style={{ gap: 12 }}>
          <View><T size="heading">Check these first</T><T color={colors.text2}>Your AI uses a note only after you approve it.</T></View>
          {waiting.map((fact) => <Edit key={fact.id} fact={fact} busy={!!busy} onSave={save} onDelete={() => remove(fact)} onReject={() => void save(fact, false)} />)}
        </View>
      )}

      <View style={{ gap: 12 }}>
        <T size="heading">What your AI knows</T>
        {CATEGORIES.map(([key, title, icon, hint]) => {
          const facts = all.facts.filter(({ category, verification }) => category === key && verification === "verified");
          return (
            <View key={key} style={[box.card, { gap: 10 }]}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Icon name={icon} /><T size="strong" style={{ flex: 1 }}>{title}</T></View>
              {!facts.length && !(key === "schedule" && all.calendar) && <T size="small" color={colors.text2}>{hint}</T>}
              {facts.map((fact) => open === fact.id ? <Edit key={fact.id} fact={fact} busy={!!busy} onSave={save} onDelete={() => remove(fact)} onClose={() => setOpen(null)} /> : (
                <Press key={fact.id} accessibilityRole="button" accessibilityHint="Opens it to change or delete" onPress={() => setOpen(fact.id)} style={{ minHeight: 48, paddingVertical: 6, flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <T>{fact.content}</T>
                    <T size="small" color={colors.text2}>{`${PERMISSIONS.find(([name]) => name === fact.permission)?.[1]}. ${FROM[fact.source]}. ${recently(fact.updated_at)}`}</T>
                  </View>
                  <Icon name="edit" size={18} color={colors.text2} />
                </Press>
              ))}
              {key === "schedule" && <CalendarLink link={all.calendar} busy={!!busy} run={run} />}
              {key === "people" && (
                <View style={{ gap: 4 }}>
                  {all.contacts.map(({ id, name, phone }) => (
                    <View key={id} style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <View style={{ flex: 1 }}><T>{name}</T><T size="small" color={colors.text2}>{`Trusted contact, ${phone}`}</T></View>
                      <Quiet text="Remove" label={`Remove ${name}`} color={colors.errorText} disabled={!!busy} onPress={() => void run("Deleting", () => deleteContact(id))} />
                    </View>
                  ))}
                  {!!SimCalls && <Quiet text="Add a trusted contact" disabled={!!busy} onPress={() => void choose()} style={{ alignItems: "flex-start", paddingHorizontal: 0 }} />}
                </View>
              )}
            </View>
          );
        })}
        {rejected.length > 0 && (
          <View style={[box.card, { gap: 14 }]}>
            <T size="strong">Not used</T>
            {rejected.map((fact) => open === fact.id ? <Edit key={fact.id} fact={fact} busy={!!busy} onSave={save} onDelete={() => remove(fact)} onClose={() => setOpen(null)} /> : <Quiet key={fact.id} text={fact.content} color={colors.text2} onPress={() => setOpen(fact.id)} style={{ alignItems: "flex-start", paddingHorizontal: 0 }} />)}
          </View>
        )}
      </View>
    </View>
  );
}

/** One note: its words, its category and who may hear it. */
function Edit({ fact, busy, onSave, onDelete, onReject, onClose }: { fact: Fact; busy: boolean; onSave: (fact: Fact, approved: boolean) => void; onDelete: () => void; onReject?: () => void; onClose?: () => void }) {
  const [now, setNow] = useState(fact);
  return (
    <View style={[box.card, { gap: 14, borderColor: colors.border }]}>
      <Field label="Note" multiline maxLength={500} value={now.content} onChangeText={(content) => setNow((old) => ({ ...old, content }))} />
      <Choice fit label="Category" value={now.category} options={CATEGORIES.map(([key, title]) => [key, title] as const)} onChange={(category) => setNow((old) => ({ ...old, category }))} />
      <Choice fit label="Who may hear it" value={now.permission} options={PERMISSIONS} onChange={(permission) => setNow((old) => ({ ...old, permission }))} />
      <T size="small" color={colors.text2}>{MEANS[now.permission]}</T>
      <Button text={onClose ? "Save" : "Approve"} disabled={busy || !now.content.trim()} onPress={() => onSave(now, true)} />
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Quiet text="Delete" color={colors.errorText} disabled={busy} onPress={onDelete} />
        {onReject && <Quiet text="Do not use" disabled={busy} onPress={onReject} />}
        {onClose && <Quiet text="Close" onPress={onClose} />}
      </View>
    </View>
  );
}

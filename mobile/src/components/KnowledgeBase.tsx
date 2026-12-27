import { File } from "expo-file-system";
import { useCallback, useEffect, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { explain, Problem } from "@/lib/api";
import { readPaper, recently } from "@/lib/assistant";
import { asAnswer, boxesFor, hears, joined, LONGEST_ANSWER, TALK, type Box } from "@/lib/form";
import { addContact, addKnowledge, CATEGORIES, type Category, deleteContact, deleteFact, fillForm, getKnowledge, MEANS, PERMISSIONS, saveFact, saveForm, type Fact, type Knowledge, type Permission } from "@/lib/knowledge";
import type { Person } from "@/lib/questions";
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

type Draft = { value?: string; permission?: Permission };
/** What the AI was taught, and what is written in the boxes but not saved yet. */
export function useKnowledge(who?: Person) {
  const [all, setAll] = useState<Knowledge | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const load = useCallback(() => { setNote(""); getKnowledge().then(setAll).catch((error) => setNote(explain(error).message)); }, []);
  useEffect(load, [load]);

  /** True when it worked. */
  async function run(what: string, work: () => Promise<Knowledge>) {
    setBusy(what);
    setNote("");
    try {
      const found = await work();
      setAll(found);
      if (found.left_out) setNote("Some parts were left out, because they were not clear or had a code or password.");
      return true;
    } catch (error) {
      setNote(explain(error).message);
      return false;
    } finally {
      setBusy("");
    }
  }
  const saved = (box: Box) => all?.facts.find(({ field, verification }) => field === box.key && verification === "verified");
  const read = (box: Box) => {
    const fact = saved(box), draft = drafts[box.key];
    const value = draft?.value ?? (fact ? asAnswer(box, fact.content) : "");
    return { value, permission: draft?.permission ?? fact?.permission ?? hears(box, value) };
  };
  const changed = (box: Box) => {
    const fact = saved(box), { value, permission } = read(box);
    return fact ? value.trim() !== asAnswer(box, fact.content) || (!!value.trim() && permission !== fact.permission) : !!value.trim();
  };
  /** The boxes of one topic, or of all, that are not saved yet. */
  const unsaved = (category?: Category) => CATEGORIES.filter(([key]) => !category || key === category).flatMap(([key]) => boxesFor(who, key)).filter(changed);
  /** Saves them. True when everything is saved. */
  async function save(category?: Category) {
    const boxes = unsaved(category);
    if (!boxes.length) return true;
    const done = await run("Saving", () => saveForm(boxes.map((box) => ({ field: box.key, ...read(box) }))));
    if (done) setDrafts((old) => Object.fromEntries(Object.entries(old).filter(([key]) => !boxes.some((box) => box.key === key))));
    return done;
  }
  const write = (box: Box, to: Draft) => { setNote(""); setDrafts((old) => ({ ...old, [box.key]: { ...old[box.key], ...to } })); };
  /** Puts what was said into the boxes, behind what is there already. True when something was found. */
  async function fill(text: string, asked?: number) {
    setBusy("Writing it into your form");
    setNote("");
    try {
      const { filled, left_out } = await fillForm(text, who, asked);
      const boxes = CATEGORIES.flatMap(([key]) => boxesFor(who, key)).filter(({ key }) => filled[key]);
      setDrafts((old) => ({ ...old, ...Object.fromEntries(boxes.map((box) => [box.key, { ...old[box.key], value: joined(old[box.key]?.value ?? read(box).value, filled[box.key]) }])) }));
      if (left_out) setNote("Some parts found no place, or had a code or password. Please check your answers.");
      return true;
    } catch (error) {
      setNote(explain(error).message);
      return false;
    } finally {
      setBusy("");
    }
  }
  /** The boxes with an answer. An emptied box stays until it is saved, so it does not vanish while someone types. */
  const answered = () => CATEGORIES.flatMap(([key]) => boxesFor(who, key)).filter((box) => saved(box) || drafts[box.key]?.value !== undefined);
  /** Approved notes of a topic that are not in one of its boxes. */
  const more = (category: Category) => (all?.facts ?? []).filter((fact) => fact.category === category && fact.verification === "verified" && !boxesFor(who, category).some(({ key }) => key === fact.field));
  return { who, all, busy, note, setNote, load, run, read, write, unsaved, save, fill, answered, more };
}
type Known = ReturnType<typeof useKnowledge>;

/** One box of the form, with who may hear the answer below it. */
function Answer({ box: one, known }: { box: Box; known: Known }) {
  const [choosing, setChoosing] = useState(false);
  const { value, permission } = known.read(one);
  const calls = one.category === "calls", asks = calls ? "Use it for calls from" : "Who may hear it";
  const options = calls ? PERMISSIONS.filter(([key]) => key !== "ask") : PERMISSIONS;
  return (
    <View style={{ gap: 4 }}>
      <Field label={one.label} multiline maxLength={LONGEST_ANSWER} placeholder={one.example && `Example: ${one.example}`} value={value} onChangeText={(to) => known.write(one, { value: to })} style={{ minHeight: 48 }} />
      {!!value.trim() && (
        <>
          <Press accessibilityRole="button" accessibilityState={{ expanded: choosing }} accessibilityLabel={`${asks}: ${PERMISSIONS.find(([key]) => key === permission)?.[1]}. Change`} onPress={() => setChoosing(!choosing)} style={look.hears}>
            <Icon name={permission === "public" ? "globe" : permission === "trusted" ? "people" : "lock"} size={18} color={colors.text2} />
            <T size="small" color={colors.text2} style={{ flex: 1 }}>{`${asks}: ${PERMISSIONS.find(([key]) => key === permission)?.[1]}`}</T>
            <T size="small" color={colors.primary}>{choosing ? "Close" : "Change"}</T>
          </Press>
          {choosing && <Choice fit label={asks} value={permission} options={options} onChange={(to) => { known.write(one, { permission: to }); setChoosing(false); }} />}
          {(permission === "private" || permission === "ask") && <T size="small" color={colors.text2}>{MEANS[permission]}</T>}
        </>
      )}
    </View>
  );
}

/** One topic as a form. Below the boxes are its other notes, the calendar or the trusted contacts. */
export function Topic({ category, known }: { category: Category; known: Known }) {
  const [open, setOpen] = useState<string | null>(null);
  const { all, busy, run } = known;
  if (!all) return known.note ? <Button text="Try again" onPress={known.load} /> : <Waiting />;
  const notes = known.more(category);
  async function choose() {
    const person = await SimCalls?.pickContact().catch(() => null);
    if (person) await run("Saving", () => addContact(person.name, person.phone));
  }
  return (
    <View style={{ gap: 18 }}>
      {boxesFor(known.who, category).map((one) => <Answer key={one.key} box={one} known={known} />)}
      {category === "schedule" && <CalendarLink link={all.calendar} busy={!!busy} run={run} />}
      {category === "people" && (
        <View style={{ gap: 4 }}>
          <T size="strong">Trusted contacts</T>
          <T size="small" color={colors.text2}>They may hear what you mark for trusted contacts.</T>
          {all.contacts.map(({ id, name, phone }) => (
            <View key={id} style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ flex: 1 }}><T>{name}</T><T size="small" color={colors.text2}>{phone}</T></View>
              <Quiet text="Remove" label={`Remove ${name}`} color={colors.errorText} disabled={!!busy} onPress={() => void run("Deleting", () => deleteContact(id))} />
            </View>
          ))}
          {!!SimCalls && <Quiet text="Add a trusted contact" disabled={!!busy} onPress={() => void choose()} style={{ alignItems: "flex-start", paddingHorizontal: 0 }} />}
        </View>
      )}
      {notes.length > 0 && (
        <View style={{ gap: 4 }}>
          <T size="strong">Your other notes</T>
          {notes.map((fact) => open === fact.id ? <Edit key={fact.id} fact={fact} known={known} onClose={() => setOpen(null)} /> : (
            <Press key={fact.id} accessibilityRole="button" accessibilityHint="Opens it to change or delete" onPress={() => setOpen(fact.id)} style={{ minHeight: 48, paddingVertical: 6, flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <T>{fact.content}</T>
                <T size="small" color={colors.text2}>{`${PERMISSIONS.find(([name]) => name === fact.permission)?.[1]}. ${FROM[fact.source]}. ${recently(fact.updated_at)}`}</T>
              </View>
              <Icon name="edit" size={18} color={colors.text2} />
            </Press>
          ))}
        </View>
      )}
    </View>
  );
}

/** Notes that the AI sorted. It uses none of them before the person approves it. */
export function Waits({ known }: { known: Known }) {
  const waiting = (known.all?.facts ?? []).filter(({ verification }) => verification === "pending");
  return waiting.length > 0 && (
    <View style={{ gap: 12 }}>
      <View><T size="heading">Check these first</T><T color={colors.text2}>Your AI uses a note only after you approve it.</T></View>
      {waiting.map((fact) => <Edit key={fact.id} fact={fact} known={known} />)}
    </View>
  );
}

const LONG_PAUSE = 60; // 2.4 seconds: people stop to think when they talk about themselves.
/** Three questions, answered by talking. The AI fills the boxes and the person checks them, so nobody has to type. */
export function Talk({ known, onHand, toTop }: { known: Known; /** The next question is at the top. */ toTop: () => void; /** Opens the form with all boxes. */ onHand: () => void }) {
  const { who, all, busy, run } = known;
  const [at, setAt] = useState(0);
  const [heard, setHeard] = useState<[string, string] | null>(null); // Where the words come from, and the words.
  const [typing, setTyping] = useState(false);
  const [words, setWords] = useState("");
  const asks = TALK[who ?? "other"], question = asks[at];
  async function take(said: string, asked?: number, from = "You said") {
    setHeard(said.length > 400 ? null : [from, said]);
    if (!(await known.fill(said, asked))) return false;
    if (asked !== undefined) setAt(Math.min(asked + 1, asks.length));
    setTimeout(toTop, 120); // After the new answers are on the page.
    return true;
  }
  const voice = useVoiceNote((said) => void take(said, question ? at : undefined), LONG_PAUSE);
  const type = async () => { if (await take(words, question ? at : undefined, "You wrote")) { setWords(""); setTyping(false); } };
  async function upload() {
    const picked = await File.pickFileAsync({ mimeTypes: FILES }).catch(() => null);
    if (!picked || picked.canceled) return;
    if (picked.result.size > MOST_FILE) return known.setNote("Please choose a file of up to 4 MB.");
    let text = "";
    const done = await run("Reading", async () => { text = (await readPaper(await picked.result.base64())).text; return getKnowledge(); });
    if (done) await take(text, undefined, "From your file");
  }
  if (!all) return known.note ? <Button text="Try again" onPress={known.load} /> : <Waiting />;
  const listening = voice.state === "listening", blocked = !!busy || voice.state !== "idle", answers = known.answered();
  return (
    <View style={{ gap: 16 }}>
      <View style={[box.card, { gap: 14, backgroundColor: "#e3eefe" }]}>
        <View style={{ gap: 4 }}>
          <T size="small" color={colors.text2}>{question ? `Question ${at + 1} of ${asks.length}` : "All questions done"}</T>
          <T size="heading">{question ?? "Do you want to add anything else?"}</T>
          <T size="small" color={colors.text2}>{listening ? "Listening. Take your time, up to 30 seconds." : "Answer in Hindi, English or another Indian language, as you like."}</T>
        </View>
        <Button text={listening ? "Stop, I am done" : voice.state === "writing" ? "Writing it down" : busy || "Tap and speak"} disabled={!!busy || voice.state === "writing"} onPress={() => (listening ? voice.finish() : void voice.listen())} style={{ minHeight: 60 }} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" }}>
          <Quiet text={typing ? "Close" : "Type it"} disabled={blocked} onPress={() => setTyping(!typing)} style={{ paddingHorizontal: 0 }} />
          <Quiet text="Photo or file" label="Add a photo or file" disabled={blocked} onPress={() => void upload()} style={{ paddingHorizontal: 0 }} />
          {!!question && <Quiet text="Next question" disabled={blocked} onPress={() => { known.setNote(""); setAt(at + 1); }} style={{ paddingHorizontal: 0 }} />}
        </View>
        {typing && (
          <>
            <Field label="Your answer" multiline maxLength={6000} value={words} onChangeText={setWords} />
            <Button text={busy || "Add"} color={colors.white} on={colors.primary} disabled={blocked || !words.trim()} onPress={() => void type()} />
          </>
        )}
        {heard && <View accessibilityLiveRegion="polite"><T size="small" color={colors.text2}>{heard[0]}</T><T>{heard[1]}</T></View>}
        <Notice text={voice.problem?.message} />
      </View>
      {at === 1 && <View style={box.card}><CalendarLink link={all.calendar} busy={!!busy} run={run} /></View>}
      {answers.length > 0 && (
        <View style={[box.card, { gap: 18 }]}>
          <View><T size="heading">Check your answers</T><T color={colors.text2}>Change anything that is wrong. Your AI uses them after you tap Save and continue.</T></View>
          {answers.map((one) => <Answer key={one.key} box={one} known={known} />)}
        </View>
      )}
      <Quiet text={answers.length ? "See all boxes" : "I want to fill it in myself"} disabled={blocked} onPress={onHand} />
      <T size="small" color={colors.text2}>Never say or write a password, OTP or bank detail. We do not keep your voice or file.</T>
    </View>
  );
}

/** Talk, type or add a file, and the AI sorts it into the six topics. */
export function Easy({ known, toTop }: { known: Known; /** New notes wait at the top of the page. */ toTop?: () => void }) {
  const { busy, run } = known;
  const [typing, setTyping] = useState(false);
  const [words, setWords] = useState("");
  const sorted = (done: boolean) => { if (done && toTop) setTimeout(toTop, 120); return done; }; // After the new note is on the page.
  const sort = async (said: string, source: Fact["source"]) => sorted(await run("Sorting", () => addKnowledge(said, source)));
  const voice = useVoiceNote((said) => void sort(said, "voice"));
  const type = async () => { if (await sort(words, "text")) { setWords(""); setTyping(false); } };
  async function upload() {
    const picked = await File.pickFileAsync({ mimeTypes: FILES }).catch(() => null);
    if (!picked || picked.canceled) return;
    sorted(await run("Reading", async () => {
      if (picked.result.size > MOST_FILE) throw new Problem("Please choose a file of up to 4 MB.");
      return addKnowledge((await readPaper(await picked.result.base64())).text, "document");
    }));
  }
  const listening = voice.state === "listening", blocked = !!busy || voice.state !== "idle";
  return (
    <View style={[box.card, { gap: 14, backgroundColor: "#e3eefe" }]}>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={[box.badge, { backgroundColor: colors.white }]}><Icon name="attach" /></View>
        <View style={{ flex: 1 }}>
          <T size="strong">Add more easily</T>
          <T size="small" color={colors.text2}>{listening ? "Listening. Say it in your own words, up to 30 seconds at a time." : "Say it, type it, or add a PDF, DOCX, TXT or photo of up to 4 MB. Your AI sorts it, and you check it."}</T>
        </View>
      </View>
      <Button text={listening ? "Stop, I am done" : voice.state === "writing" ? "Writing it down" : busy || "Talk to AI"} disabled={!!busy || voice.state === "writing"} onPress={() => (listening ? voice.finish() : void voice.listen())} />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button text="Type" color={colors.white} on={colors.primary} disabled={blocked} style={{ flex: 1 }} onPress={() => setTyping(!typing)} />
        <Button text="Add a file" color={colors.white} on={colors.primary} disabled={blocked} style={{ flex: 1 }} onPress={() => void upload()} />
      </View>
      {typing && (
        <>
          <Field label="Tell your AI" multiline maxLength={6000} value={words} onChangeText={setWords} placeholder={"I am free after 6 PM\nBlouse stitching starts at 450 rupees"} style={{ minHeight: 110 }} />
          <Button text={busy || "Add"} disabled={blocked || !words.trim()} onPress={() => void type()} />
        </>
      )}
      <Notice text={voice.problem?.message} />
      <T size="small" color={colors.text2}>We do not keep the file. Never add a password, OTP or bank detail.</T>
    </View>
  );
}

/** The six topics as a list, for changes after the setup. */
export function KnowledgeBase({ who, toTop }: { who?: Person; toTop?: () => void }) {
  const known = useKnowledge(who);
  const [shown, setShown] = useState<Category | null>(null); // The row that is open.
  const [open, setOpen] = useState<string | null>(null);
  const { all, busy, note } = known;
  if (!all) return note ? <><Notice text={note} /><Button text="Try again" onPress={known.load} /></> : <Waiting />;
  const rejected = all.facts.filter(({ verification }) => verification === "rejected");
  const added = (key: Category) => all.facts.filter(({ category, verification }) => category === key && verification === "verified").length + (key === "people" ? all.contacts.length : 0) + (key === "schedule" && all.calendar ? 1 : 0);
  return (
    <View style={{ gap: 16 }}>
      <Waits known={known} />
      <View style={[box.card, { paddingVertical: 4, paddingHorizontal: 14 }]}>
        {CATEGORIES.map(([key, title, icon, hint], i) => {
          const count = added(key), on = shown === key;
          return (
            <View key={key} style={i > 0 && look.next}>
              <Press accessibilityRole="button" accessibilityLabel={`${title}, ${count ? `${count} added` : "nothing added yet"}. ${hint}`} accessibilityState={{ expanded: on }} onPress={() => { setShown(on ? null : key); known.setNote(""); }} style={look.row}>
                <View style={box.badge}><Icon name={icon} /></View>
                <View style={{ flex: 1 }}><T size="strong">{title}</T><T size="small" color={colors.text2}>{hint}</T></View>
                <View style={[look.pill, count > 0 && { backgroundColor: "#d3f2e5" }]}><T size="small" maxFontSizeMultiplier={1.1} color={count ? "#0f6b43" : colors.primary}>{count ? `${count} added` : "Add"}</T></View>
                <View style={{ transform: [{ rotate: on ? "90deg" : "0deg" }] }}><Icon name="chevron" size={18} color={colors.text2} /></View>
              </Press>
              {on && (
                <View style={{ gap: 16, paddingBottom: 14 }}>
                  <Topic category={key} known={known} />
                  <Notice text={note} />
                  <Button text={busy || (known.unsaved(key).length ? "Save" : "Saved")} disabled={!!busy || !known.unsaved(key).length} onPress={() => void known.save(key)} />
                </View>
              )}
            </View>
          );
        })}
      </View>
      <Easy known={known} toTop={toTop} />
      {!shown && <Notice text={note} />}
      {rejected.length > 0 && (
        <View style={[box.card, { gap: 14 }]}>
          <T size="strong">Not used</T>
          {rejected.map((fact) => open === fact.id ? <Edit key={fact.id} fact={fact} known={known} onClose={() => setOpen(null)} /> : <Quiet key={fact.id} text={fact.content} color={colors.text2} onPress={() => setOpen(fact.id)} style={{ alignItems: "flex-start", paddingHorizontal: 0 }} />)}
        </View>
      )}
    </View>
  );
}

/** One note: its words, its category and who may hear it. */
function Edit({ fact, known, onClose }: { fact: Fact; known: Known; /** Missing while the note waits for a yes. */ onClose?: () => void }) {
  const [now, setNow] = useState(fact);
  const busy = !!known.busy;
  const save = async (approved: boolean) => { if (await known.run("Saving", () => saveFact(approved ? now : fact, approved))) onClose?.(); };
  const remove = () => Alert.alert("Delete this note?", fact.content, [{ text: "Keep it", style: "cancel" }, { text: "Delete", style: "destructive", onPress: () => void known.run("Deleting", () => deleteFact(fact.id)) }]);
  return (
    <View style={[box.card, { gap: 14, borderColor: colors.border }]}>
      <Field label="Note" multiline maxLength={500} value={now.content} onChangeText={(content) => setNow((old) => ({ ...old, content }))} />
      <Choice fit label="Category" value={now.category} options={CATEGORIES.map(([key, title]) => [key, title] as const)} onChange={(category) => setNow((old) => ({ ...old, category }))} />
      <Choice fit label="Who may hear it" value={now.permission} options={PERMISSIONS} onChange={(permission) => setNow((old) => ({ ...old, permission }))} />
      <T size="small" color={colors.text2}>{MEANS[now.permission]}</T>
      <Button text={onClose ? "Save" : "Approve"} disabled={busy || !now.content.trim()} onPress={() => void save(true)} />
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Quiet text="Delete" color={colors.errorText} disabled={busy} onPress={remove} />
        {!onClose && <Quiet text="Do not use" disabled={busy} onPress={() => void save(false)} />}
        {onClose && <Quiet text="Close" onPress={onClose} />}
      </View>
    </View>
  );
}

const look = StyleSheet.create({
  row: { minHeight: 72, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 10 },
  hears: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8 },
  next: { borderTopWidth: 1, borderTopColor: colors.bg2 },
  pill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 14, backgroundColor: colors.bg2 },
});

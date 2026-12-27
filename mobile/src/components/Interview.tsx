import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { File } from "expo-file-system";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import type { AiVoice } from "@/lib/api";
import { ASK_VOICES } from "@/lib/askVoices";
import { askUi, askWords } from "@/lib/askWords";
import { readPaper, type Language } from "@/lib/assistant";
import { boxesFor, FIRST, FORM, LONGEST_ANSWER, type Box } from "@/lib/form";
import { CATEGORIES, getKnowledge } from "@/lib/knowledge";
import { allowMicrophone, onLeave } from "@/lib/microphone";
import { isPass, put } from "@/lib/said";
import { useVoiceNote } from "@/lib/useVoiceNote";
import { CalendarLink } from "./CalendarLink";
import { box } from "./Flow";
import { Icon } from "./Icon";
import { Answer, FILES, MOST_FILE, type Known } from "./KnowledgeBase";
import { Press, Ring } from "./Motion";
import { Button, colors, Notice, Quiet, T, Waiting } from "./ui";

const LONG_PAUSE = 60; // 2.4 seconds: people stop to think when they talk about themselves.
const byKey = (key: string) => FORM.find((one) => one.key === key)!;

/** The AI asks one question after the other in the person’s main language, aloud, and writes the answer down. The person sees each answer before it counts. */
export function useInterview(known: Known, voice: AiVoice | null, language: Language) {
  const words = askUi;
  const first = FIRST[known.who ?? "other"].map(byKey);
  const rest = CATEGORIES.flatMap(([key]) => boxesFor(known.who, key)).filter((one) => !first.includes(one));
  const [stage, setStage] = useState<"start" | "ask" | "check">("start");
  const [more, setMore] = useState(false); // The other boxes, after the first questions.
  const [at, setAt] = useState(0);
  const [typing, setTyping] = useState(false);
  const [quiet, setQuiet] = useState(false); // The person wants to type, so the AI does not speak.
  const [asking, setAsking] = useState(false); // The AI is speaking.
  const [heard, setHeard] = useState("");
  const [missed, setMissed] = useState(false);
  const [also, setAlso] = useState<string[]>([]); // Other boxes that the same answer filled.
  const list = more ? rest : first, now = stage === "ask" ? list[at] : undefined;
  const has = (one: Box) => !!known.read(one).value.trim();

  const player = useAudioPlayer(null);
  const { didJustFinish } = useAudioPlayerStatus(player);
  const listens = useRef(false); // After this question the microphone opens by itself.
  const note = useVoiceNote((said) => void take(said), LONG_PAUSE);
  const hush = () => { listens.current = false; setAsking(false); player.pause(); };
  useEffect(() => {
    const watcher = onLeave(() => { listens.current = false; setAsking(false); player.pause(); });
    return () => watcher.remove();
  }, [player]);
  useEffect(() => {
    if (!didJustFinish) return;
    setAsking(false);
    if (listens.current) { listens.current = false; void note.listen(); }
  // The end of the sound is the only thing that may open the microphone.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [didJustFinish]);

  async function say(one: Box, then: boolean) {
    listens.current = then;
    try {
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
      player.replace(ASK_VOICES[language][voice ?? "female"][one.key]);
      player.play();
      setAsking(true);
    } catch { hush(); } // The question is on the screen as well.
  }
  function show(to: number, of = list, silent = quiet) {
    hush();
    note.cancel();
    known.setNote("");
    setHeard(""); setMissed(false); setAlso([]); setTyping(silent);
    if (to >= of.length) return setStage("check");
    setAt(to);
    setStage("ask");
    if (!silent) void say(of[to], !has(of[to]));
  }
  /** The first question without an answer. */
  const open = (of: Box[]) => { const next = of.findIndex((one) => !has(one)); return next < 0 ? of.length : next; };
  async function start(silent: boolean) {
    const mute = silent || !(await allowMicrophone().catch(() => false));
    setQuiet(mute); setMore(false);
    show(open(first), first, mute);
    if (mute && !silent) known.setNote(words.noMic);
  }
  function askMore() { setMore(true); show(open(rest), rest); }
  async function take(said: string) {
    if (!now) return;
    if (isPass(said)) return next();
    setHeard(said); setMissed(false); setAlso([]);
    const found = await known.fill(said, now.key);
    if (!found) return;
    setMissed(found.missed);
    setAlso(found.boxes.filter((key) => key !== now.key));
  }
  /** Saves this answer and asks the next question. An answer from before is passed by. */
  async function next() {
    hush();
    note.cancel();
    if (!(await known.save())) return;
    const later = list.findIndex((one, i) => i > at && !has(one));
    show(later < 0 ? list.length : later);
  }
  function back() {
    if (stage === "check") return show(list.length - 1);
    if (at > 0) return show(at - 1);
    hush(); note.cancel(); known.setNote("");
    if (more) { setMore(false); setStage("check"); } else setStage("start");
  }
  const stop = () => { hush(); note.cancel(); };
  const speak = () => { hush(); setTyping(false); void note.listen(); };
  const own = () => { if (now) known.write(now, { value: heard.slice(0, LONGEST_ANSWER) }); setMissed(false); };
  const busy = !!known.busy || note.state === "writing";
  return {
    language, words, stage, setStage, more, list, at, now, typing, setTyping, asking, heard, missed, also, note, busy, stop, speak, own, start, askMore, next, back, open,
    again: () => { note.cancel(); if (now) void say(now, false); }, left: rest.filter((one) => !has(one)).length, answered: !!now && has(now), first,
    skipAll: () => { stop(); setStage("check"); },
  };
}
export type Interviewed = ReturnType<typeof useInterview>;

/** The words above each page of the talk. */
export function interviewText({ stage, now, at, list, language, words }: Interviewed) {
  if (now) return { must: false, tag: put(words.question, { n: at + 1, all: list.length }), title: askWords(language, now).ask, text: askWords(language, now).why };
  if (stage === "check") return { title: words.checkTitle, text: words.checkText };
  return { art: require("../../assets/robot-chat.png"), must: false, title: words.title, text: words.intro };
}

const TIPS = [["mic", "tip1", "tip1text"], ["check", "tip2", "tip2text"], ["lock", "tip3", "tip3text"]] as const;

export function Interview({ talk, known, onHand }: { talk: Interviewed; known: Known; /** Opens the form with all boxes. */ onHand: () => void }) {
  const { stage, now, note, busy, asking, typing, heard, missed, also, first, words, language } = talk;
  if (!known.all) return known.note ? <Button text="Try again" onPress={known.load} /> : <Waiting />;
  const calendar = <View style={box.card}><CalendarLink link={known.all.calendar} busy={busy} run={known.run} /></View>;

  async function upload() {
    const picked = await File.pickFileAsync({ mimeTypes: FILES }).catch(() => null);
    if (!picked || picked.canceled) return;
    if (picked.result.size > MOST_FILE) return known.setNote("Please choose a file of up to 4 MB.");
    let text = "";
    const done = await known.run("Reading", async () => { text = (await readPaper(await picked.result.base64())).text; return getKnowledge(); });
    if (done && (await known.fill(text))) talk.setStage("check");
  }
  const file = <Quiet text={known.busy ? words.wait : words.file} disabled={busy} onPress={() => void upload()} />;

  if (stage === "start") return (
    <View style={{ gap: 12 }}>
      <View style={[box.card, { gap: 16 }]}>
        {TIPS.map(([icon, title, text]) => (
          <View key={title} style={{ flexDirection: "row", gap: 12 }}>
            <View style={box.badge}><Icon name={icon} /></View>
            <View style={{ flex: 1 }}><T size="strong">{words[title]}</T><T size="small" color={colors.text2}>{words[text]}</T></View>
          </View>
        ))}
      </View>
      <Button text={words.typeAll} color={colors.white} on={colors.primary} disabled={busy} onPress={() => void talk.start(true)} />
      {file}
    </View>
  );

  if (!now) {
    const answers = known.answered();
    return (
      <View style={{ gap: 16 }}>
        {answers.length > 0 ? <View style={[box.card, { gap: 18 }]}>{answers.map((one) => <Answer key={one.key} box={one} known={known} />)}</View>
          : <View style={box.card}><T>{words.nothing}</T></View>}
        {calendar}
        {talk.open(first) < first.length && <Button text={words.open} color={colors.white} on={colors.primary} disabled={busy} onPress={() => void talk.start(false)} />}
        {talk.open(first) >= first.length && talk.left > 0 && <Button text={put(words.more, { n: talk.left })} color={colors.white} on={colors.primary} disabled={busy} onPress={talk.askMore} />}
        <Quiet text={words.boxes} disabled={busy} onPress={onHand} />
      </View>
    );
  }

  const help = askWords(language, now), listening = note.state === "listening", working = busy;
  const does = working ? words.writing : listening ? words.listening : asking ? words.asking : talk.answered ? words.again : words.speak;
  const timed = first.some(({ key }) => key === "busy") ? "busy" : first.some(({ key }) => key === "hours") ? "hours" : "callback";
  return (
    <View style={{ gap: 14 }}>
      <View style={look.help}>
        <T size="strong">{help.tell}</T>
        {!!help.example && <T color={colors.text2}>{`${words.example}: “${help.example}”`}</T>}
      </View>
      {!typing && (
        <View style={{ alignItems: "center", gap: 8 }}>
          <View style={look.middle}>
            <Ring size={84} on={listening} color={colors.primary} />
            <Press deep={0.94} accessibilityRole="button" accessibilityLabel={does} accessibilityState={{ disabled: working, busy: working }} disabled={working} onPress={() => (listening ? note.finish() : talk.speak())} style={[look.mic, listening && { backgroundColor: colors.errorText }, working && { backgroundColor: colors.muted }]}>
              {listening ? <View style={look.stop} /> : <Icon name={asking ? "speaker" : "mic"} size={34} color={colors.white} />}
            </Press>
          </View>
          <View accessibilityLiveRegion="polite"><T size="strong" style={{ textAlign: "center" }}>{does}</T></View>
        </View>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: 20 }}>
        <Quiet text={words.hear} disabled={working || listening || asking} onPress={talk.again} />
        <Quiet text={typing ? words.speakInstead : words.type} disabled={working || listening} onPress={() => { if (typing) talk.speak(); else { talk.stop(); talk.setTyping(true); } }} />
      </View>
      <Notice text={note.problem?.message} />
      {missed && (
        <View accessibilityLiveRegion="polite" style={[box.card, { gap: 6 }]}>
          <T size="small" color={colors.text2}>{words.said}</T><T>{heard}</T>
          <T size="strong">{words.missed}</T>
          <Quiet text={words.own} disabled={working} onPress={talk.own} style={{ alignItems: "flex-start", paddingHorizontal: 0 }} />
        </View>
      )}
      {(typing || talk.answered) && <View style={[box.card, { gap: 14 }]}>
        <Answer key={now.key} box={now} known={known} example={help.example} label={typing ? words.answer : words.wrote} />
        {also.map(byKey).map((one) => <Answer key={one.key} box={one} known={known} label={`${words.also}: ${one.label}`} />)}
      </View>}
      {now.key === timed && calendar}
    </View>
  );
}

const look = StyleSheet.create({
  help: { gap: 4, padding: 14, borderRadius: 20, backgroundColor: "#e3eefe" },
  middle: { width: 120, height: 104, alignItems: "center", justifyContent: "center" },
  mic: { width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary },
  stop: { width: 26, height: 26, borderRadius: 6, backgroundColor: colors.white },
});

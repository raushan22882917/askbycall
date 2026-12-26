import { useKeepAwake } from "expo-keep-awake";
import { Stack } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Alert, BackHandler, Image, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, withSpring } from "react-native-reanimated";
import type { Kind } from "@/lib/assistant";
import { clock } from "@/lib/lines";
import type { useAssistantCall } from "@/lib/useAssistantCall";
import { Bubbles } from "./Bubbles";
import { box, Flow, Steps } from "./Flow";
import { Icon, type IconName } from "./Icon";
import { Press, Ring } from "./Motion";
import { colors, Field, Notice, T, Waiting } from "./ui";

const STATES = { connecting: "Starting", listening: "Listening to you", thinking: "Thinking", speaking: "AI is speaking", idle: "", reporting: "Writing the report" };
const STEPS = ["Starting", "In Conversation", "Finishing"];
const SHAPE = [0.16, 0.3, 0.5, 0.78, 1, 0.7, 0.44, 0.26, 0.14];

/** One bar. It follows the sound softly instead of jumping from step to step. */
function Bar({ part, loud, height, color }: { part: number; loud: number; height: number; color: string }) {
  const tall = Math.max(5 / height, part * loud);
  const move = useAnimatedStyle(() => ({ transform: [{ scaleY: withSpring(tall, { damping: 16, stiffness: 220, mass: 0.5, reduceMotion: ReduceMotion.System }) }] }));
  return <Animated.View style={[{ width: 5, height, borderRadius: 3, backgroundColor: color }, move]} />;
}

/** Bars that move with the sound of the call, so it is clear that it hears you. */
function Wave({ level, height, color = "#8fbcf8" }: { level: number; height: number; color?: string }) {
  const loud = 0.45 + Math.min(1, level * 7) * 0.55;
  return (
    <View accessible={false} style={{ height, flexDirection: "row", alignItems: "center", gap: 4 }}>
      {SHAPE.map((part, i) => <Bar key={i} part={part} loud={loud} height={height} color={color} />)}
    </View>
  );
}

function Tile({ icon, text, on, onPress }: { icon: IconName; text: string; on?: boolean; onPress: () => void }) {
  return (
    <Press accessibilityRole="button" accessibilityLabel={text} accessibilityState={on === undefined ? undefined : { selected: on }} onPress={onPress} style={[look.tile, on && { backgroundColor: "#cfe2fd" }]}>
      <Icon name={icon} color={on ? colors.primary : colors.text2} />
      <T size="strong" maxFontSizeMultiplier={1.1} numberOfLines={1} style={{ fontSize: 14, lineHeight: 19 }}>{text}</T>
    </Press>
  );
}

/** The running call. Until real calls start, the person plays the other side. */
export function LiveCall({ call, kind, who, phone, about }: { call: ReturnType<typeof useAssistantCall>; kind: Kind | "back"; who: string; phone?: string; about: string }) {
  useKeepAwake();
  const page = useRef<ScrollViewInstance>(null);
  // On a small phone the robot is smaller, so the steps below it stay in view.
  const robot = useWindowDimensions().height < 860 ? 116 : 168;
  const [words, setWords] = useState(false);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [sent, setSent] = useState(0);
  const { live, end, phase, lines, muted, speaker } = call;
  const level = muted && phase === "listening" ? 0 : call.levels.at(-1) ?? 0;
  const mine = kind === "back"; // The AI talks to the person themself, about a finished call.
  const title = mine ? "Your AI Calls You" : "AI Calling";
  const you = mine ? "You" : kind === "incoming" ? "Caller" : who;

  const back = () => {
    if (words) return setWords(false);
    Alert.alert("End this call?", mine ? "Your AI saves what you said so far." : "The report is written from what was said so far.", [{ text: "Keep talking", style: "cancel" }, { text: "End call", style: "destructive", onPress: end }]);
  };
  // The Android back button does the same as the arrow, so a call is never left running unseen.
  useEffect(() => {
    if (!live) return;
    const watcher = BackHandler.addEventListener("hardwareBackPress", () => { back(); return true; });
    return () => watcher.remove();
  });
  useEffect(() => {
    if (words) page.current?.scrollToEnd({ animated: true });
    else page.current?.scrollTo({ y: 0, animated: false });
  }, [words, lines.length]);

  const still = <Stack.Screen options={{ gestureEnabled: false }} />;
  const task = (
    <View accessible style={[box.card, look.task]}>
      <View style={box.badge}><Icon name={kind === "incoming" ? "note" : "calendar"} /></View>
      <View style={{ flex: 1 }}><T size="strong">{mine ? "Finished call" : "Task"}</T><T size="small" color={colors.text2} numberOfLines={4}>{about}</T></View>
    </View>
  );
  const face = (
    <View style={look.face}>
      <Wave level={level} height={72} />
      <View style={{ alignItems: "center", justifyContent: "center" }}>
        <Ring size={robot} on={live && phase === "connecting"} color="#a9d0fc" />
        <Ring size={robot} wait={1100} on={live && phase === "connecting"} color="#a9d0fc" />
        <Image source={require("../../assets/robot-round.png")} style={[look.robot, { width: robot, height: robot, borderRadius: robot / 2 }]} accessible={false} />
      </View>
      <Wave level={level} height={72} />
    </View>
  );

  if (!live)
    return (
      <Flow title={title} foot={null}>
        {still}{face}
        <View style={{ alignItems: "center", gap: 4 }}><T size="title">{mine ? "Saving your answer" : "Writing the report"}</T><T color={colors.text2} style={look.middle}>{mine ? "Writing down what you want next." : "Checking every detail against the words of the call."}</T></View>
        <Steps names={STEPS} at={2} />
        <View style={{ alignItems: "center" }}><Waiting /></View>
      </Flow>
    );

  if (words)
    return (
      <Flow page={page} title="Live Conversation" onBack={back} foot={(
        <>
          <Notice text={call.problem?.message} />
          <Field key={sent} label="Speak, or type your answer" autoFocus={typing} value={text} onChangeText={setText} maxLength={500} returnKeyType="send"
            onSubmitEditing={({ nativeEvent }) => { if (nativeEvent.text.trim()) { call.type(nativeEvent.text); setText(""); setSent(sent + 1); } }} />
        </>
      )}>
        {still}
        <View accessibilityLiveRegion="polite" style={[look.pill, phase === "speaking" && { backgroundColor: "#cdf3e3" }]}>
          <Wave level={level} height={22} color={phase === "speaking" ? "#16915a" : colors.primary} />
          <T size="strong" color={phase === "speaking" ? "#0b5f3b" : colors.text}>{muted && phase === "listening" ? "You are muted" : STATES[phase]}</T>
        </View>
        <Bubbles lines={lines} place={you} />
        <View style={[box.card, look.transcript]}>
          <Icon name="note" /><View style={{ flex: 1 }}><T size="strong">Live Transcript</T><T size="small" color={colors.text2}>Words only, no sound saved</T></View>
        </View>
      </Flow>
    );

  return (
    <Flow page={page} title={title} onBack={back} foot={(
      <>
        <Notice text={call.problem?.message} />
        <Press accessibilityRole="button" accessibilityLabel="End call" onPress={end} style={look.end}>
          <Icon name="hangup" size={28} color={colors.white} /><T size="strong" color={colors.white} style={{ fontSize: 18 }}>End Call</T>
        </Press>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
          <Tile icon={muted ? "mute" : "mic"} text={muted ? "Muted" : "Mute"} on={muted} onPress={call.mute} />
          <Tile icon="speaker" text="Speaker" on={speaker} onPress={call.loud} />
          <Tile icon="note" text="Transcript" onPress={() => { setTyping(false); setWords(true); }} />
          <Tile icon="keyboard" text="Type" onPress={() => { setTyping(true); setWords(true); }} />
        </View>
      </>
    )}>
      {still}
      <View style={look.pill}><Icon name={kind === "outgoing" ? "out" : "in"} size={18} /><T size="strong" style={{ fontSize: 15 }}>{mine ? "Call in the app" : kind === "incoming" ? "Incoming test call" : "Outgoing test call"}</T></View>
      {face}
      <View style={{ alignItems: "center", gap: 2 }}>
        <View style={look.pill}>
          <T accessibilityLiveRegion="polite" size="strong">{muted && phase === "listening" ? "You are muted" : STATES[phase]}</T>
          <T accessibilityLabel={`${call.seconds} seconds`} color={colors.text2} style={{ fontVariant: ["tabular-nums"] }}>{clock(call.seconds)}</T>
        </View>
        <T size="title" style={look.middle}>{who}</T>
        {!!phone && <T color={colors.text2}>{phone}</T>}
        <T size="small" color={colors.text2} style={look.middle}>{mine ? "Ask about the call, or say what to do next" : kind === "incoming" ? "You play the caller" : "No real phone rings. You play this person"}</T>
      </View>
      {task}
      <Steps names={STEPS} at={phase === "connecting" ? 0 : 1} />
    </Flow>
  );
}

const look = StyleSheet.create({
  middle: { textAlign: "center" },
  pill: { alignSelf: "center", minHeight: 36, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 6, borderRadius: 18, backgroundColor: "#d9e8fd" },
  face: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  robot: { borderWidth: 3, borderColor: colors.white },
  task: { flexDirection: "row", alignItems: "center", gap: 12 },
  transcript: { flexDirection: "row", alignItems: "center", gap: 12 },
  end: { alignSelf: "center", minWidth: 200, minHeight: 56, paddingHorizontal: 28, borderRadius: 28, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: "#d92d3a" },
  tile: { flex: 1, minHeight: 72, borderRadius: 20, alignItems: "center", justifyContent: "center", gap: 4, backgroundColor: colors.card, boxShadow: "0 2px 12px rgba(41, 68, 136, 0.06)" },
});

import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, Share, StyleSheet, View } from "react-native";
import { Bubbles } from "@/components/Bubbles";
import { Pill, verdict } from "@/components/CallCard";
import { box, Flow } from "@/components/Flow";
import { Icon, type IconName } from "@/components/Icon";
import { Forward } from "@/components/Intro";
import { After } from "@/components/Leads";
import { Facts, Getting, Head, Round } from "@/components/Summary";
import { Button, colors, Notice, Quiet, T } from "@/components/ui";
import { asLines, recently } from "@/lib/assistant";
import { asText, booking, facts, nameOf, type Fact } from "@/lib/facts";
import { clock } from "@/lib/lines";
import { useTalk } from "@/lib/useTalk";

const FIRST = 6;

/** One call from the history: who, when, what was said, and what the AI found. */
export default function Details() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { talk, task, trouble, setTrouble, load, leave, askDelete, again } = useTalk(id);
  const [every, setEvery] = useState(false);
  if (!talk?.report) return <Getting title="Call Details" trouble={trouble} onBack={leave} retry={() => { setTrouble(""); load(); }} />;

  const { report } = talk;
  const incoming = talk.kind === "incoming";
  const lines = asLines(talk.lines);
  const long = lines.length > FIRST + 2; // One or two more lines are not worth a tap.
  const missed = lines.length > 0 && !lines.some((line) => line.role === "user");
  const result = verdict({ kind: talk.kind, status: report.kind === "outgoing" ? report.status : null, urgency: report.kind === "incoming" ? report.urgency : null, missed, written: true });
  const [when, time] = recently(talk.started_at).split(", ");
  const phone = talk.phone || talk.from;
  const found: Fact[] = [...(report.kind === "outgoing" ? [["check", "Booking", booking(report)] as Fact] : []), ...facts(report)];
  const more = () => Alert.alert(nameOf(talk), undefined, [
    { text: "Close", style: "cancel" },
    { text: "Delete call", style: "destructive", onPress: askDelete },
    { text: "Share summary", onPress: () => void Share.share({ message: asText(talk, task) }).catch(() => setTrouble("Sharing did not open.")) },
  ], { cancelable: true });

  return (
    <Flow title="Call Details" onBack={leave} side={<Round icon="more" label="More" onPress={more} />}
      foot={(
        <View style={{ flexDirection: "row", gap: 10 }}>
          {again && <Button text={again.text} color={colors.card} on={colors.primary} onPress={again.go} style={{ flex: 1, borderRadius: 26, borderWidth: 1.5, borderColor: colors.border }} />}
          <View style={{ flex: 1 }}><Forward text="Done" icon="tick" arrow={false} onPress={leave} /></View>
        </View>
      )}>
      <Notice text={trouble} />
      <View style={[box.card, { gap: 12 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={look.face}><Icon name={incoming ? "person" : "building"} size={34} /></View>
          <View style={{ flex: 1 }}><T size="heading">{nameOf(talk)}</T>{!!phone && <T selectable color={colors.text2}>{phone}</T>}{!!task && <T size="small" color={colors.text2}>{task}</T>}</View>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Pill text={incoming ? "Incoming call" : "Outgoing call"} icon={incoming ? "in" : "out"} color="#1a56c4" back="#d5e6fd" />
          <Pill {...result} />
          {!talk.real && <Pill text="Test call" icon="info" color={colors.text2} back={colors.bg2} />}
        </View>
      </View>

      <View style={[box.card, { flexDirection: "row", paddingHorizontal: 8 }]}>
        <Cell icon="calendar" name="Date" value={when} /><View style={look.line} /><Cell icon="clock" name="Time" value={time} /><View style={look.line} /><Cell icon="clock" name="Duration" value={clock(talk.seconds ?? 0)} />
      </View>

      <View style={box.card}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Icon name="wave" /><T size="strong" style={{ flex: 1 }}>Call Recording</T><T size="small" color={colors.text2}>Not recorded</T></View>
        <T size="small" color={colors.text2} style={{ marginTop: 4 }}>AskByCall keeps only the words of a call, not the sound.</T>
      </View>

      <View style={[box.card, { gap: 8 }]}>
        <Head icon="chat" text="Conversation Transcript" />
        {lines.length ? <Bubbles lines={every || !long ? lines : lines.slice(0, FIRST)} place={incoming ? nameOf(talk) : talk.contact ?? "They"} /> : <T color={colors.text2}>The words of this call were not kept.</T>}
        {long && <Quiet text={every ? "Show less" : `Show all ${lines.length} messages`} onPress={() => setEvery(!every)} />}
      </View>

      <View style={box.card}>
        <Head icon="sparkle" text="Key Information (AI)" />
        {report.check.length > 0 && <View style={{ paddingBottom: 12 }}><Notice text="Some details could not be matched to the words of the call. Please check them." /></View>}
        {found.length ? <Facts list={found} green /> : <T color={colors.text2}>{report.summary}</T>}
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/assistant/analysis/[id]", params: { id } })} style={({ pressed }) => [look.next, pressed && { opacity: 0.6 }]}>
          <T size="strong" color={colors.primary}>See Call Analysis</T><Icon name="arrow" size={18} />
        </Pressable>
        {!missed && lines.length > 0 && <After id={id} lead={talk.lead_id} />}
      </View>
    </Flow>
  );
}

const Cell = ({ icon, name, value }: { icon: IconName; name: string; value: string }) => (
  <View accessible style={{ flex: 1, alignItems: "center", gap: 2 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}><Icon name={icon} size={16} /><T size="small" maxFontSizeMultiplier={1.1} color={colors.text2} style={{ fontSize: 14 }}>{name}</T></View>
    <T size="strong" maxFontSizeMultiplier={1.1} numberOfLines={1} style={{ fontSize: 15, fontVariant: ["tabular-nums"] }}>{value}</T>
  </View>
);

const look = StyleSheet.create({
  face: { width: 68, height: 68, borderRadius: 34, alignItems: "center", justifyContent: "center", backgroundColor: "#d5e6fd" },
  line: { width: 1, backgroundColor: colors.border },
  next: { minHeight: 48, marginTop: 8, marginBottom: -8, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
});

import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { recently, type IncomingReport, type OutgoingReport, type SessionDetail } from "@/lib/assistant";
import { booking, facts, spoken, type Fact } from "@/lib/facts";
import { clock } from "@/lib/lines";
import { box, Flow } from "./Flow";
import { Icon, type IconName } from "./Icon";
import { Button, colors, Notice, Rule, T, Waiting } from "./ui";

type Look = [title: string, text: string, icon: IconName, color: string, back: string];
const GREEN = "#16915a", AMBER = "#a86500", RED = "#c9303c";
const OUTGOING: Record<OutgoingReport["status"], Look> = {
  done: ["Task Completed", "Every question was answered.", "tick", GREEN, "#ddf5ea"],
  partly: ["Partly Completed", "Some questions are still open.", "info", AMBER, "#fdefd8"],
  not_done: ["Not Completed", "Your questions were not answered.", "minus", RED, "#fde4e7"],
  no_answer: ["No Answer", "Nobody spoke on this call.", "minus", RED, "#fde4e7"],
};
const INCOMING: Record<IncomingReport["urgency"], Look> = {
  urgent: ["Urgent Message", "Someone needs you today.", "bell", RED, "#fde4e7"],
  soon: ["Message For You", "It matters in the next two days.", "bell", AMBER, "#fdefd8"],
  normal: ["Message For You", "It is not urgent.", "tick", GREEN, "#ddf5ea"],
};
const SPAM: Look = ["Sales Or Scam Call", "It looks unwanted, so no reminder was made.", "minus", AMBER, "#fdefd8"];

export function Banner({ report }: { report: IncomingReport | OutgoingReport }) {
  const [title, text, icon, color, back] = report.kind === "incoming" ? (report.spam ? SPAM : INCOMING[report.urgency]) : OUTGOING[report.status];
  return (
    <View accessible style={[look.banner, { backgroundColor: back }]}>
      <View style={[look.mark, { backgroundColor: color }]}><Icon name={icon} size={30} color={colors.white} /></View>
      <View style={{ flex: 1 }}><T size="heading">{title}</T><T size="small">{text}</T></View>
    </View>
  );
}

const Row = ({ icon, name, value, color = colors.primary, children }: { icon: IconName; name: string; value?: string | null; color?: string; children?: ReactNode }) =>
  value ? (
    <View>
      <Rule />
      <View accessible style={look.row}>
        <Icon name={icon} size={22} color={color} />
        <T size="strong" maxFontSizeMultiplier={1.2} style={{ width: 92, fontSize: 16 }}>{name}</T>
        <View style={{ flex: 1 }}><T selectable style={{ fontSize: 16 }}>{value}</T>{children}</View>
      </View>
    </View>
  ) : null;

export const Head = ({ icon, text }: { icon: IconName; text: string }) => <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingBottom: 10 }}><Icon name={icon} /><T size="heading">{text}</T></View>;

export function Details({ talk, task }: { talk: SessionDetail; task?: string | null }) {
  const incoming = talk.kind === "incoming";
  return (
    <View style={box.card}>
      <Head icon="note" text="Call Details" />
      <Row icon="clip" name="Task" value={task} />
      <Row icon="call" name={incoming ? "Called from" : "Called to"} value={incoming ? talk.from : talk.contact} />
      <Row icon="call" name="Phone" value={talk.phone} />
      <Row icon="clock" name="Duration" value={clock(talk.seconds ?? 0)} />
      <Row icon="translate" name="Language" value={spoken(talk.language)} />
      <Row icon="calendar" name="Time" value={recently(talk.started_at)} />
      <Row icon="info" name="Kind" value={talk.real ? "Real phone call" : "Test call, no real phone rang"} />
    </View>
  );
}

const Doubt = ({ check }: { check: string[] }) => (check.length ? <Notice text="Some details could not be matched to the words of the call. Please check them below." /> : null);

export function Outcome({ report: r, lines }: { report: IncomingReport | OutgoingReport; lines: SessionDetail["lines"] }) {
  const meaning = (words: string) => lines.find((line) => line.content === words)?.translation;
  return (
    <View style={[box.card, { backgroundColor: "#eef9f4" }]}>
      <Head icon="check" text="Result" />
      <View style={{ gap: 12, paddingBottom: 12 }}><T>{r.summary}</T><Doubt check={r.check} /></View>
      {r.kind === "outgoing" && (
        <>
          <Row color={GREEN} icon="check" name="Booking" value={booking(r)}>
            {r.agreed && <T size="small" color={colors.text2}>{[r.agreed.words, meaning(r.agreed.words)].filter(Boolean).join("\n")}</T>}
            {r.agreed?.sure !== undefined && <T size="small" color={colors.text2}>Second AI check: {r.agreed.sure}% sure</T>}
          </Row>
          {r.answers.map(({ question, answer, words }, i) => (
            <View key={i}>
              <Rule />
              <View accessible style={{ gap: 2, paddingVertical: 10 }}>
                <T size="small" color={colors.text2}>{question}</T>
                <T size="strong" color={answer ? colors.text : colors.errorText}>{answer ?? "Not answered"}</T>
                {words && <T size="small" color={colors.text2}>They said: {words}</T>}
                {words && meaning(words) && <T size="small" color={colors.text2}>It means: {meaning(words)}</T>}
              </View>
            </View>
          ))}
        </>
      )}
      {facts(r).map(([icon, name, value]) => <Row key={name} color={GREEN} icon={icon} name={name} value={value} />)}
    </View>
  );
}

/** Names and values in one table. */
export const Facts = ({ list, green }: { list: Fact[]; green?: boolean }) => (
  <View style={[look.table, green && { backgroundColor: "#e8f8f0", borderColor: "#c9ecdb" }]}>
    {list.map(([icon, name, value], i) => (
      <View key={name}>
        {i > 0 && <Rule color={green ? "#c9ecdb" : colors.border} />}
        <View accessible style={look.row}>
          <Icon name={icon} size={22} color={green ? GREEN : colors.primary} />
          <T size="strong" maxFontSizeMultiplier={1.2} style={{ width: 92, fontSize: 16 }}>{name}</T>
          <T selectable style={{ flex: 1, fontSize: 16 }}>{value}</T>
        </View>
      </View>
    ))}
  </View>
);

export const Round = ({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [look.round, pressed && { opacity: 0.7 }]}><Icon name={icon} size={22} color={colors.text} /></Pressable>
);

/** While a report is read, or when it could not be. */
export const Getting = ({ title, trouble, onBack, retry }: { title: string; trouble: string; onBack: () => void; retry: () => void }) => (
  <Flow title={title} onBack={onBack} foot={null}>{trouble ? <><Notice text={trouble} /><Button text="Try again" onPress={retry} /></> : <><T size="heading">Getting the report</T><Waiting /></>}</Flow>
);

const look = StyleSheet.create({
  banner: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 18 },
  mark: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
  table: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 12, backgroundColor: colors.input },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: colors.card, boxShadow: "0 4px 14px rgba(41, 68, 136, 0.08)" },
  row: { flexDirection: "row", gap: 10, paddingVertical: 10 },
});

import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { type IncomingReport, type OutgoingReport, type SessionDetail } from "@/lib/assistant";
import { booking, facts, type Fact } from "@/lib/facts";
import { box, Flow } from "./Flow";
import { Icon, type IconName } from "./Icon";
import { Button, colors, Notice, Rule, T, Waiting } from "./ui";

const GREEN = "#16915a";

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

/** While a report is read, or when it could not be. */
export const Getting = ({ title, trouble, onBack, retry }: { title: string; trouble: string; onBack: () => void; retry: () => void }) => (
  <Flow title={title} onBack={onBack} foot={null}>{trouble ? <><Notice text={trouble} /><Button text="Try again" onPress={retry} /></> : <><T size="heading">Getting the report</T><Waiting /></>}</Flow>
);

const look = StyleSheet.create({
  table: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 12, backgroundColor: colors.input },
  row: { flexDirection: "row", gap: 10, paddingVertical: 10 },
});

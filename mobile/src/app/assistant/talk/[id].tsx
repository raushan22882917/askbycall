import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { Reminders } from "@/components/Assistant";
import { Bubbles } from "@/components/Bubbles";
import { box, Flow } from "@/components/Flow";
import { Forward } from "@/components/Intro";
import { After } from "@/components/Leads";
import { Banner, Details, Getting, Outcome } from "@/components/Summary";
import { Button, colors, Notice, Quiet, T } from "@/components/ui";
import { asLines } from "@/lib/assistant";
import { useTalk } from "@/lib/useTalk";

/** The report right after a call, with every word that was said. */
export default function Report() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { talk, task, trouble, setTrouble, load, leave, askDelete, again } = useTalk(id);
  if (!talk?.report) return <Getting title="Call Summary" trouble={trouble} onBack={leave} retry={() => { setTrouble(""); load(); }} />;
  const { report, reminders } = talk;
  const lines = asLines(talk.lines);
  return (
    <Flow title="Call Summary" onBack={leave} side={<Quiet text="Delete" label="Delete this call" color={colors.errorText} onPress={askDelete} style={{ paddingHorizontal: 0 }} />}
      foot={(
        <View style={{ flexDirection: "row", gap: 10 }}>
          {again && <Button text={again.text} color={colors.card} on={colors.primary} onPress={again.go} style={{ flex: 1, borderRadius: 26, borderWidth: 1.5, borderColor: colors.border }} />}
          <View style={{ flex: 1 }}><Forward text="Done" icon="tick" arrow={false} onPress={leave} /></View>
        </View>
      )}>
      <Banner report={report} />
      <Notice text={trouble} />
      <Outcome report={report} lines={talk.lines} />
      {reminders.length > 0 && <View style={box.card}><T size="heading">Things to do</T><Reminders list={reminders} /></View>}
      {lines.some((line) => line.role === "user") && <View style={box.card}><T size="heading">Written by AI</T><After id={id} lead={talk.lead_id} /></View>}
      <Details talk={talk} task={task} />
      {lines.length > 0 && <><T size="heading">Everything that was said</T><Bubbles lines={lines} place={report.kind === "incoming" ? report.caller_name ?? "Caller" : talk.contact ?? "They"} /></>}
    </Flow>
  );
}

import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Share, View } from "react-native";
import { box, Flow } from "@/components/Flow";
import { Icon, type IconName } from "@/components/Icon";
import { Forward } from "@/components/Intro";
import { After } from "@/components/Leads";
import { Getting, Head } from "@/components/Summary";
import { colors, Notice, T } from "@/components/ui";
import { explain } from "@/lib/api";
import { day, recently, writeMinutes, type SessionDetail } from "@/lib/assistant";
import { minutesText, nameOf } from "@/lib/facts";
import { useTalk } from "@/lib/useTalk";

type Item = { text: string; under?: string };

/** The minutes of one call. For an older call they are written when the page is opened. */
export default function MinutesPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { talk: opened, trouble, setTrouble, load, leave } = useTalk(id);
  const [written, setWritten] = useState<SessionDetail | null>(null);
  const [wrong, setWrong] = useState("");
  const talk = written ?? opened;
  const missing = !!opened?.report && !opened.minutes;
  const write = useCallback(() => { writeMinutes(id).then(setWritten).catch((error) => setWrong(explain(error).message)); }, [id]);
  useEffect(() => { if (missing) write(); }, [missing, write]);

  const m = talk?.minutes;
  if (!m) return written && !wrong ? <Flow title="Meeting Minutes" onBack={leave} foot={null}><View style={box.card}><T color={colors.text2}>There are no minutes, because nobody spoke or the words were not kept.</T></View></Flow>
    : <Getting title="Meeting Minutes" trouble={wrong || trouble} onBack={leave} retry={() => { setWrong(""); setTrouble(""); if (missing) write(); else load(); }} />;
  const who = nameOf(talk);
  const tasks = (side: "you" | "them"): Item[] => m.tasks.filter((task) => task.who === side).map((task) => ({ text: task.text, under: task.due_on ? `By ${day(task.due_on)}` : undefined }));
  return (
    <Flow title="Meeting Minutes" onBack={leave} foot={<Forward text="Share Minutes" icon="share" arrow={false} onPress={() => void Share.share({ message: minutesText(talk, m) }).catch(() => setTrouble("Sharing did not open."))} />}>
      <Notice text={trouble} />
      <View style={[box.card, { gap: 4 }]}><T size="heading">{m.title || who}</T><T color={colors.text2}>{who}, {recently(talk.started_at)}</T></View>
      <Part icon="chat" title="Discussed" list={m.points.map((text) => ({ text }))} />
      <Part icon="check" title="Decided" none="Nothing was decided on this call." list={m.decisions.map(({ text, words }) => ({ text, under: `They said: ${words}` }))} />
      <Part icon="tick" title="Your tasks" list={tasks("you")} />
      <Part icon="person" title={`Tasks for ${who === "Unknown caller" ? "the caller" : who}`} list={tasks("them")} />
      <Part icon="info" title="Still open" list={m.open.map((text) => ({ text }))} />
      {!!talk.lead_id && <View style={box.card}><After id={id} lead={talk.lead_id} only="lead" /></View>}
      <T size="small" color={colors.text2}>Written by AI from the words of the call. Please check important details.</T>
    </Flow>
  );
}

const Part = ({ icon, title, list, none }: { icon: IconName; title: string; list: Item[]; none?: string }) =>
  !list.length && !none ? null : (
    <View style={[box.card, { gap: 10 }]}>
      <Head icon={icon} text={title} />
      {!list.length && <T color={colors.text2}>{none}</T>}
      {list.map(({ text, under }, i) => (
        <View key={i} accessible style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ paddingTop: 4 }}><Icon name="chevron" size={16} /></View>
          <View style={{ flex: 1 }}><T selectable>{text}</T>{!!under && <T size="small" color={colors.text2}>{under}</T>}</View>
        </View>
      ))}
    </View>
  );

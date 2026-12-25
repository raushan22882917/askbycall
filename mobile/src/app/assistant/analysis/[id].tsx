import { createEventInCalendarAsync } from "expo-calendar/legacy";
import { Directory } from "expo-file-system";
import { useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Linking, Pressable, Share, StyleSheet, View, type ScrollViewInstance } from "react-native";
import { Choice, Reminders } from "@/components/Assistant";
import { box, Flow } from "@/components/Flow";
import { Icon, type IconName } from "@/components/Icon";
import { Forward } from "@/components/Intro";
import { Facts, Getting, Head, Round } from "@/components/Summary";
import { Button, colors, Field, Notice, Rule, T } from "@/components/ui";
import { explain } from "@/lib/api";
import { addReminder, day } from "@/lib/assistant";
import { asText, facts, nameOf, spoken, takeaways, type Fact } from "@/lib/facts";
import { useTalk } from "@/lib/useTalk";

const DAY = 86_400_000;
/** The date on this phone, such as 2026-12-26. */
const inDays = (days: number) => {
  const date = new Date(Date.now() + days * DAY);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
};

/** What the AI understood from one call, and what to do next. */
export default function Analysis() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { talk, task, trouble, setTrouble, load, leave } = useTalk(id);
  const page = useRef<ScrollViewInstance>(null);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [text, setText] = useState("");
  const [due, setDue] = useState("");
  const [wrong, setWrong] = useState("");
  const [note, setNote] = useState("");
  if (!talk?.report) return <Getting title="Call Analysis" trouble={trouble} onBack={leave} retry={() => { setTrouble(""); load(); }} />;

  const { report, reminders } = talk;
  const who = nameOf(talk);
  const points = takeaways(report);
  const found: Fact[] = [...facts(report), ["translate", "Language", spoken(talk.language)]];
  const said = report.follow_up_date && report.follow_up_date >= inDays(0) ? report.follow_up_date : null;
  const days = [...new Map<string, string>([...(said ? [[said, day(said)] as const] : []), [inDays(1), "Tomorrow"], [inDays(3), "In 3 days"], [inDays(7), "In a week"]].map(([date, name]) => [date, name]))];

  const start = () => {
    setText(reminders.length ? "" : report.kind === "outgoing" && report.next ? report.next.slice(0, 200) : `Follow up with ${who}`);
    setDue(days[0][0]);
    setWrong("");
    setNote("");
    setAdding(true);
    setTimeout(() => page.current?.scrollToEnd({ animated: true }), 100);
  };
  const save = async () => {
    setSaving(true);
    setWrong("");
    try {
      await addReminder(id, text, due);
      setAdding(false);
      setNote("Saved. You will also see it in Tasks.");
      load();
    } catch (error) {
      setWrong(explain(error).message);
    }
    setSaving(false);
  };
  // The calendar opens with the event filled in. The person checks the time and saves it there.
  const calendar = () => {
    const date = Date.parse(`${said ?? inDays(1)}T00:00:00Z`);
    createEventInCalendarAsync({ title: `Follow up: ${who}`, notes: asText(talk, task), allDay: true, startDate: new Date(date), endDate: new Date(date + DAY) }).catch(() => setNote("No calendar app was found."));
  };
  const whatsapp = () => void Linking.openURL(`whatsapp://send?text=${encodeURIComponent(asText(talk, task))}`).catch(() => setNote("WhatsApp was not found on this phone."));
  const share = () => void Share.share({ message: asText(talk, task) }).catch(() => setNote("Sharing did not open."));
  const download = async () => {
    setNote("");
    let folder: Directory;
    try { folder = await Directory.pickDirectoryAsync(); } catch { return; } // The person closed the folder list.
    try {
      const name = `AskByCall ${who.replace(/[^\p{L}\p{M}\p{N} ]+/gu, "").trim().slice(0, 40)} ${talk.started_at.slice(0, 10)}`;
      await folder.createFile(name, "text/plain").write(asText(talk, task));
      setNote(`Saved as “${name}”.`);
    } catch {
      setNote("The file could not be saved there. Please choose another folder.");
    }
  };

  return (
    <Flow page={page} title="Call Analysis" onBack={leave} side={<Round icon="share" label="Share this summary" onPress={share} />}
      foot={adding ? (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button text="Cancel" color={colors.card} on={colors.primary} onPress={() => setAdding(false)} style={look.second} />
          <View style={{ flex: 1 }}><Forward text={saving ? "Saving" : "Save"} icon="tick" arrow={false} disabled={saving || text.trim().length < 3} onPress={save} /></View>
        </View>
      ) : (
        <>
          <Notice text={note || trouble} />
          <Forward text="Create Follow-up" icon="follow" arrow={false} onPress={start} />
          <Pressable accessibilityRole="button" onPress={download} style={({ pressed }) => [look.second, look.wide, pressed && { opacity: 0.7 }]}><Icon name="download" size={22} /><T size="strong" color={colors.primary}>Download Summary</T></Pressable>
        </>
      )}>
      <View style={look.top}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={look.face}><Icon name="clip" size={34} /></View>
          <View style={{ flex: 1 }}><T size="heading">Call Summary</T><T size="small" color={colors.text2}>Written by AI from the words of the call with {who}.</T></View>
        </View>
        <T>{report.summary}</T>
      </View>
      {report.check.length > 0 && <Notice text="Some details could not be matched to the words of the call. Please check them." />}

      {points.length > 0 && (
        <View style={[box.card, { gap: 10 }]}>
          <Head icon="target" text="Key Takeaways" />
          {points.map(({ text: point, about, open }, i) => (
            <View key={i} accessible style={{ flexDirection: "row", gap: 10 }}>
              <View style={[look.tick, open && { backgroundColor: "#a86500" }]}><Icon name={open ? "minus" : "tick"} size={13} color={colors.white} /></View>
              <View style={{ flex: 1 }}>{about && <T size="small" color={colors.text2}>{about}</T>}<T>{point}</T></View>
            </View>
          ))}
        </View>
      )}

      <View style={box.card}><Head icon="tag" text="Extracted Details" /><Facts list={found} /></View>

      <View style={box.card}>
        <Head icon="bolt" text="Next Actions" />
        <Reminders list={reminders} />
        <Act icon="calendar" text="Add to calendar" onPress={calendar} />
        <Rule />
        <Act icon="chat" text="Send summary on WhatsApp" onPress={whatsapp} />
      </View>

      {adding && (
        <View style={[box.card, { gap: 16 }]}>
          <Head icon="follow" text="New Follow-up" />
          <Field label="What to do" value={text} onChangeText={setText} maxLength={200} multiline error={wrong} />
          <Choice label="Which day" value={due} onChange={setDue} options={days} />
        </View>
      )}
    </Flow>
  );
}

const Act = ({ icon, text, onPress }: { icon: IconName; text: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [look.act, pressed && { opacity: 0.6 }]}><Icon name={icon} size={22} /><T style={{ flex: 1 }}>{text}</T><Icon name="chevron" size={18} color={colors.text2} /></Pressable>
);

const look = StyleSheet.create({
  top: { gap: 12, padding: 16, borderRadius: 18, backgroundColor: "#d9e8fd" },
  face: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: "#bdd8fb" },
  tick: { width: 22, height: 22, marginTop: 1, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: "#16915a" },
  act: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12 },
  second: { flex: 1, borderRadius: 26, borderWidth: 1.5, borderColor: colors.border },
  wide: { flex: 0, minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: colors.card },
});

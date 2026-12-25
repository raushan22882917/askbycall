import { router } from "expo-router";
import { View } from "react-native";
import { box, Flow } from "@/components/Flow";
import { Go } from "@/components/Leads";
import { Button, colors, Notice, T, Waiting } from "@/components/ui";
import { getMinutes, recently, type MinutesRow } from "@/lib/assistant";
import { useFresh } from "@/lib/useFresh";

const many = (count: number, one: string) => (count ? [`${count} ${one}${count === 1 ? "" : "s"}`] : []);
const detail = (row: MinutesRow) => [row.contact, recently(row.started_at), ...many(row.decisions, "decision"), ...many(row.tasks, "task")].filter(Boolean).join(", ");

/** The minutes of all calls, newest first. */
export default function AllMinutes() {
  const { found, trouble, load } = useFresh(getMinutes);
  return (
    <Flow title="Meeting Minutes" onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} foot={null}>
      <T color={colors.text2}>After each call, the AI writes what was discussed, what was decided and who does what.</T>
      <Notice text={trouble} />
      {!found ? (trouble ? <Button text="Try again" onPress={load} /> : <Waiting />)
        : found.length ? found.map((row) => <View key={row.id} style={[box.card, { paddingVertical: 8 }]}><Go icon="note" text={row.title || "Call"} detail={detail(row)} onPress={() => router.push({ pathname: "/assistant/minutes/[id]", params: { id: row.id } })} /></View>)
        : <View style={box.card}><T color={colors.text2}>No minutes yet. For an older call, open it and tap Meeting Minutes.</T></View>}
    </Flow>
  );
}

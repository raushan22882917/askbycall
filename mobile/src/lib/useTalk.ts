import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, Linking } from "react-native";
import { explain } from "./api";
import { deleteTalk, finishTalk, getTalk, getTask, type SessionDetail } from "./assistant";

// The call that was opened last, so going from its details to its analysis does not wait again.
let last: { talk: SessionDetail; task: string } | null = null;

/** One saved call with its report. Used by the summary, the details and the analysis. */
export function useTalk(id: string) {
  const known = last?.talk.id === id ? last : null;
  const [talk, setTalk] = useState(known?.talk ?? null);
  const [task, setTask] = useState(known?.task ?? "");
  const [trouble, setTrouble] = useState("");

  const load = useCallback(() => {
    // A call without a report was cut off, so its report is written now.
    getTalk(id).then((found) => (found.report ? found : finishTalk(id))).then(async (found) => {
      setTalk(found);
      setTrouble("");
      const about = found.task_id ? await getTask(found.task_id).then(({ plan }) => plan.purpose, () => "") : "";
      setTask(about);
      last = { talk: found, task: about };
    }).catch((error) => setTrouble(explain(error).message));
  }, [id]);
  useEffect(load, [load]);

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const askDelete = () =>
    Alert.alert("Delete this call?", "This deletes its report, words and reminders. It cannot be undone.", [
      { text: "Keep it", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteTalk(id).then(() => { last = null; leave(); }).catch((error) => setTrouble(explain(error).message)) },
    ]);

  // Only a number that was really dialled from or clearly said can be called back.
  const report = talk?.report;
  const number = (report?.kind === "incoming" ? report.caller_phone ?? talk?.from : null)?.replace(/[^\d+]/g, "") ?? "";
  const again = talk?.kind === "outgoing" && talk.task_id ? { text: "Call again", go: () => router.push({ pathname: "/assistant/task/[id]", params: { id: talk.task_id! } }) }
    : number.length >= 8 ? { text: "Call back", go: () => void Linking.openURL(`tel:${number}`).catch(() => setTrouble("No phone app was found.")) } : null;
  return { talk, task, trouble, setTrouble, load, leave, askDelete, again };
}

import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Bubbles } from "@/components/Bubbles";
import { box, Flow } from "@/components/Flow";
import { Icon, type IconName } from "@/components/Icon";
import { Forward } from "@/components/Intro";
import { LiveCall } from "@/components/LiveCall";
import { Button, colors, Notice, T, Waiting } from "@/components/ui";
import { explain } from "@/lib/api";
import { asLines, day, finishCallback, getCallback, type Callback } from "@/lib/assistant";
import { useAssistantCall } from "@/lib/useAssistantCall";
import Ring from "../../../../modules/ring";

const TITLES = { call: "A new call is planned", remind: "Your reminder is saved", nothing: "All done" } as const;

/** The AI rang the person. It tells the result of a finished call, and saves what they want next. */
export default function Answered() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [back, setBack] = useState<Callback | null>(null);
  const [trouble, setTrouble] = useState("");
  const load = useCallback(() => getCallback(id).then((found) => { setBack(found); setTrouble(""); return found; }).catch((error) => { setTrouble(explain(error).message); return null; }), [id]);
  const call = useAssistantCall(useCallback(() => void load(), [load]));
  const { start } = call;

  useEffect(() => {
    let left = false;
    Ring?.answered(id);
    // An answered one is only shown. Otherwise the talk starts at once, because the person has just picked up.
    void load().then((found) => { if (!left && found && !found.answer) void start("back", id); });
    return () => { left = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const home = () => router.replace("/");
  const again = () => { setTrouble(""); void load().then((found) => { if (found && !found.answer) void start("back", id); }); };
  if (call.phase !== "idle") return <LiveCall call={call} kind="back" who="Your AI assistant" about={back?.contact ?? "A call to you"} />;

  const answer = back?.answer;
  const problem = trouble || call.problem?.message;
  if (!back || (!answer && !back.lines.length && !problem)) return <Flow title="Your AI Calls You" onBack={home} foot={null}>{problem ? <><Notice text={problem} /><Button text="Try again" onPress={again} /></> : <Waiting />}</Flow>;
  // The talk ended, but its answer was not saved. Someone who said nothing can also start again.
  if (!answer) {
    const spoke = back.lines.some((line) => line.speaker === "person");
    const save = () => finishCallback(id).then((found) => { setBack(found); setTrouble(""); }).catch((error) => setTrouble(explain(error).message));
    return (
      <Flow title="Your AI Calls You" onBack={home} foot={<><Forward text={spoke ? "Save my answer" : "Talk now"} arrow={false} onPress={() => void (spoke ? save() : start("back", id))} /></>}>
        <View style={[box.card, { gap: 8 }]}><T size="heading">{spoke ? "Your answer is not saved yet" : "Your AI did not hear you"}</T><T>{back.summary}</T></View>
        <Notice text={problem} />
      </Flow>
    );
  }

  const icon: IconName = answer.wish === "call" ? "call" : answer.wish === "remind" ? "bell" : "tick";
  const title = answer.wish === "call" && !answer.task ? "Saved as a reminder" : TITLES[answer.wish];
  const text = answer.wish === "nothing" ? "You need nothing more for this call." : [answer.note, answer.due_on && `On ${day(answer.due_on)}`].filter(Boolean).join("\n");
  const plan = () => router.replace({ pathname: "/assistant/task/[id]", params: { id: answer.task! } });
  return (
    <Flow title="Your Answer" onBack={home} foot={(
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button text="See the report" color={colors.card} on={colors.primary} onPress={() => router.push({ pathname: "/assistant/details/[id]", params: { id: back.session } })} style={{ flex: 1, borderRadius: 26, borderWidth: 1.5, borderColor: colors.border }} />
        <View style={{ flex: 1 }}>{answer.task ? <Forward text="Check the plan" arrow={false} onPress={plan} /> : <Forward text="Done" icon="tick" arrow={false} onPress={home} />}</View>
      </View>
    )}>
      <View style={[box.card, { gap: 12 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><View style={box.badge}><Icon name={icon} /></View><T size="heading" style={{ flex: 1 }}>{title}</T></View>
        <T>{text}</T>
        {answer.words && <T size="small" color={colors.text2}>You said: {answer.words}</T>}
        {answer.task && <T size="small" color={colors.text2}>Nothing is called until you check the plan and start it.</T>}
      </View>
      <View style={[box.card, { gap: 4 }]}><T size="strong">The finished call{back.contact ? `, ${back.contact}` : ""}</T><T>{back.summary}</T></View>
      <T size="heading">What you talked about</T>
      <Bubbles lines={asLines(back.lines)} place="You" />
    </Flow>
  );
}

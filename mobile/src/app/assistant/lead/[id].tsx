import { router, useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { Alert, Linking, View } from "react-native";
import { Choice } from "@/components/Assistant";
import { box, Flow } from "@/components/Flow";
import { Forward } from "@/components/Intro";
import { Go, LeadPills } from "@/components/Leads";
import { Facts, Getting, Head } from "@/components/Summary";
import { colors, Notice, Quiet, T } from "@/components/ui";
import { explain } from "@/lib/api";
import { deleteLead, getLead, leadName, recently, setStage, STAGES, type Stage } from "@/lib/assistant";
import type { Fact } from "@/lib/facts";
import { useFresh } from "@/lib/useFresh";

/** One person who may become a customer, with the words that show it. */
export default function LeadPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { found: lead, setFound, trouble, setTrouble, load } = useFresh(useCallback(() => getLead(id), [id]));
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/assistant/leads"));
  if (!lead) return <Getting title="Lead" trouble={trouble} onBack={leave} retry={() => { setTrouble(""); load(); }} />;

  const failed = (error: unknown) => setTrouble(explain(error).message);
  const move = (stage: Stage) => {
    const before = lead.stage;
    setTrouble("");
    setFound({ ...lead, stage });
    setStage(id, stage).catch((error) => { setFound({ ...lead, stage: before }); failed(error); });
  };
  const askDelete = () => Alert.alert("Delete this lead?", "The calls stay in your history.", [
    { text: "Keep it", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: () => deleteLead(id).then(leave).catch(failed) },
  ]);
  const number = lead.phone?.replace(/[^\d+]/g, "") ?? "";
  const all: [Fact[0], string, string | null][] = [["target", "Wants", lead.wants], ["rupee", "Budget", lead.budget], ["calendar", "Timing", lead.timing], ["building", "Company", lead.company], ["call", "Phone", lead.phone]];
  return (
    <Flow title="Lead" onBack={leave} side={<Quiet text="Delete" label="Delete this lead" color={colors.errorText} onPress={askDelete} style={{ paddingHorizontal: 0 }} />}
      foot={number.length >= 8 ? <Forward text={`Call ${lead.name ?? "back"}`} icon="call" arrow={false} onPress={() => void Linking.openURL(`tel:${number}`).catch(() => setTrouble("No phone app was found."))} /> : null}>
      <Notice text={trouble} />
      <View style={[box.card, { gap: 10 }]}>
        <T size="heading">{leadName(lead)}</T>
        <LeadPills lead={lead} />
        {lead.next && <T><T size="strong">Next: </T>{lead.next}</T>}
      </View>
      <View style={box.card}><Choice label="Where it stands" value={lead.stage} onChange={move} options={STAGES} /></View>
      <View style={box.card}><Head icon="tag" text="What they said" /><Facts list={all.filter((fact): fact is Fact => !!fact[2])} /><T size="small" color={colors.text2} style={{ marginTop: 10 }}>In their words: {lead.words}</T></View>
      <View style={box.card}>
        <Head icon="call" text="Calls" />
        {lead.sessions.map((call) => <Go key={call.id} icon={call.kind === "incoming" ? "in" : "out"} text={recently(call.started_at)} detail={call.summary ?? undefined} onPress={() => router.push({ pathname: "/assistant/details/[id]", params: { id: call.id } })} />)}
      </View>
    </Flow>
  );
}

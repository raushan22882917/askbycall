import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Choice } from "@/components/Assistant";
import { box, Flow } from "@/components/Flow";
import { isOpen, LeadCard } from "@/components/Leads";
import { Button, colors, Notice, T, Waiting } from "@/components/ui";
import { getLeads } from "@/lib/assistant";
import { useFresh } from "@/lib/useFresh";

const SHOW = [["open", "Open"], ["hot", "Hot"], ["closed", "Closed"]] as const;
const EMPTY = { open: "No leads yet. When a caller wants to buy something from you, the AI adds them here by itself.", hot: "Nobody is ready to buy right now.", closed: "Leads you mark as won or lost will be here." };

/** People who may become customers, found by the AI in the calls. */
export default function Leads() {
  const { found, trouble, load } = useFresh(getLeads);
  const [show, setShow] = useState<(typeof SHOW)[number][0]>("open");
  const list = (found ?? []).filter((lead) => (show === "closed" ? !isOpen(lead) : isOpen(lead) && (show === "open" || lead.interest === "hot")));
  return (
    <Flow title="Leads" onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} foot={null}>
      <T color={colors.text2}>People who may buy from you. The AI finds them in your calls.</T>
      <Choice label="Show" value={show} onChange={setShow} options={SHOW} />
      <Notice text={trouble} />
      {!found ? (trouble ? <Button text="Try again" onPress={load} /> : <Waiting />)
        : list.length ? <View style={{ gap: 10 }}>{list.map((lead) => <LeadCard key={lead.id} lead={lead} />)}</View>
        : <View style={box.card}><T color={colors.text2}>{EMPTY[show]}</T></View>}
    </Flow>
  );
}

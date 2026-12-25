import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { RefreshControl } from "react-native";
import { Choice, History } from "@/components/Assistant";
import { colors, Notice, Page, T, Waiting } from "@/components/ui";
import type { Kind } from "@/lib/assistant";
import { useOverview } from "@/lib/useOverview";

type Show = Kind | "all";
const EMPTY = { all: "Reports of your calls will be here.", incoming: "Messages from callers will be here.", outgoing: "Reports of the calls the AI makes will be here." };

export default function Calls() {
  const { show: asked } = useLocalSearchParams<{ show?: Show }>();
  const { all, trouble, pulling, pull } = useOverview();
  const [show, setShow] = useState<Show>(asked ?? "all");
  const [last, setLast] = useState(asked);
  if (asked !== last) {
    setLast(asked);
    setShow(asked ?? "all");
  }
  return (
    <Page bar refresh={<RefreshControl refreshing={pulling} tintColor={colors.primary} onRefresh={pull} />}>
      <T size="title" style={{ marginTop: 12 }}>Calls</T>
      <Choice label="Show" value={show} onChange={setShow} options={[["all", "All"], ["incoming", "Incoming"], ["outgoing", "Outgoing"]]} />
      <Notice text={trouble} />
      {all ? <History rows={all.sessions.filter((row) => show === "all" || row.kind === show)} empty={EMPTY[show]} /> : !trouble && <Waiting />}
    </Page>
  );
}

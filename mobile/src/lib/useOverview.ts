import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { explain } from "./api";
import { getOverview, type Overview } from "./assistant";

/** Everything the assistants did, read again each time the page is opened or pulled down. */
export function useOverview() {
  const [all, setAll] = useState<Overview | null>(null);
  const [trouble, setTrouble] = useState("");
  const [pulling, setPulling] = useState(false);
  const load = useCallback(() => getOverview().then((found) => {
    setAll(found);
    setTrouble("");
  }).catch((error) => setTrouble(explain(error).message)), []);
  useFocusEffect(useCallback(() => void load(), [load]));
  const pull = async () => {
    setPulling(true);
    await load();
    setPulling(false);
  };
  return { all, trouble, pulling, pull };
}

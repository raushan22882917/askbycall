import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { explain } from "./api";

/** Reads something from the server each time the page is opened. */
export function useFresh<T>(read: () => Promise<T>) {
  const [found, setFound] = useState<T | null>(null);
  const [trouble, setTrouble] = useState("");
  const load = useCallback(() => read().then((got) => { setFound(got); setTrouble(""); }).catch((error) => setTrouble(explain(error).message)), [read]);
  useFocusEffect(useCallback(() => void load(), [load]));
  return { found, setFound, trouble, setTrouble, load };
}

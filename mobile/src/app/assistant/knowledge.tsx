import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import type { ScrollViewInstance } from "react-native";
import { Flow } from "@/components/Flow";
import { KnowledgeBase } from "@/components/KnowledgeBase";
import { About } from "@/components/Tiles";
import { getOverview } from "@/lib/assistant";
import type { Person } from "@/lib/questions";

export default function YourKnowledge() {
  const page = useRef<ScrollViewInstance>(null);
  const [who, setWho] = useState<Person>(); // Unknown shows the boxes for everyone.
  useEffect(() => { getOverview().then((found) => setWho(found.settings?.handling?.person)).catch(() => {}); }, []);
  return <Flow page={page} title="Knowledge Base" side={<About title="Knowledge Base" text={"Your AI answers callers from these notes. It uses a note only after you approve it.\n\nYou can say it, type it, or add a PDF, DOCX, TXT or photo of up to 4 MB. We do not keep the file."} />} onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} foot={null}><KnowledgeBase who={who} toTop={() => page.current?.scrollTo({ y: 0 })} /></Flow>;
}

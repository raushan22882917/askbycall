import { router } from "expo-router";
import { useRef } from "react";
import type { ScrollViewInstance } from "react-native";
import { Flow } from "@/components/Flow";
import { KnowledgeBase } from "@/components/KnowledgeBase";

export default function YourKnowledge() {
  const page = useRef<ScrollViewInstance>(null);
  return <Flow page={page} title="Knowledge Base" onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} foot={null}><KnowledgeBase toTop={() => page.current?.scrollTo({ y: 0 })} /></Flow>;
}

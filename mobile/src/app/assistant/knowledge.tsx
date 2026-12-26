import { router } from "expo-router";
import { Flow } from "@/components/Flow";
import { KnowledgeBase } from "@/components/KnowledgeBase";

export default function YourKnowledge() {
  return <Flow title="Knowledge Base" onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} foot={null}><KnowledgeBase /></Flow>;
}

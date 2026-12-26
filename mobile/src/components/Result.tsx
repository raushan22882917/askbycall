import { View } from "react-native";
import type { Result } from "@/lib/api";
import type { Line } from "@/lib/lines";
import { colors, Dot, Rule, T } from "./ui";

export function Talk({ lines, place }: { lines: Line[]; place: string }) {
  return (
    <View>
      {lines.map((line, i) => (
        <View key={i}>
          <View style={{ paddingVertical: 10 }}>
            <T size="small" color={line.role === "assistant" ? colors.primary : colors.text2}>{line.role === "assistant" ? "AskByCall" : place || "You"}</T>
            <T>{line.content}</T>
            {line.translation && <T color={colors.text2}>{line.translation}</T>}
          </View>
          <Rule />
        </View>
      ))}
    </View>
  );
}

export function ResultCard({ result }: { result: Result }) {
  const done = result.status === "done";
  const facts = [["When", result.when], ["Price", result.price], ["Next step", result.next_step]] as const;
  return (
    <View style={{ padding: 20, gap: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 4, backgroundColor: colors.card }}>
      {done ? (
        <View accessible accessibilityLabel="Done" accessibilityRole="header" style={{ alignSelf: "flex-start", marginVertical: 8, marginLeft: 2, paddingHorizontal: 16, paddingTop: 6, borderWidth: 3, borderColor: colors.primary, borderRadius: 8, transform: [{ rotate: "-6deg" }] }}>
          <T size="heading" color={colors.primary} style={{ fontSize: 28, lineHeight: 38 }}>हो गया</T>
        </View>
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Dot size={12} color={result.status === "not_done" ? colors.error : colors.warning} />
          <T size="heading">{result.status === "not_done" ? "Not done" : "Not sure, please check"}</T>
        </View>
      )}
      <T size="small" color={colors.text2}>Practice result. No real call was made</T>
      <Rule color={colors.text} />
      <T size="heading">{result.answer}</T>
      {result.why && <T color={colors.text2}>{result.why}</T>}
      {facts.map(([name, value]) => value && (
        <View key={name} style={{ gap: 12 }}>
          <Rule />
          <View style={{ flexDirection: "row" }}><T color={colors.text2} style={{ width: 96 }}>{name}</T><T style={{ flex: 1 }}>{value}</T></View>
        </View>
      ))}
      {result.proof && (
        <View style={{ gap: 6, padding: 16, borderRadius: 16, backgroundColor: colors.bg2 }}>
          <T size="small" color={colors.text2}>{done ? "The proof" : "The closest answer, not enough to be sure"}</T>
          {result.proof.asked && <T>{result.proof.asked}</T>}
          <View style={{ alignSelf: "flex-start", borderBottomWidth: done ? 2 : 0, borderColor: colors.primary }}><T size="strong">{result.proof.line}</T></View>
        </View>
      )}
    </View>
  );
}

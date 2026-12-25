import { Image, View } from "react-native";
import { clock, type Line } from "@/lib/lines";
import { Icon } from "./Icon";
import { colors, T } from "./ui";

const PURPLE = "#4a2bc2";

/** What was said, as a chat: the AI on the left, the other person on the right. */
export function Bubbles({ lines, place }: { lines: Line[]; place: string }) {
  return (
    <View style={{ gap: 12 }}>
      {lines.map((line, i) => {
        const ai = line.role === "assistant";
        // One turn is saved at once, so its time is written only on its first line.
        const second = line.second != null && line.second !== lines[i - 1]?.second ? line.second : null;
        return (
          <View key={i} accessible accessibilityLabel={`${ai ? "AI" : place}: ${line.content}${line.translation ? `. ${line.translation}` : ""}`} style={{ flexDirection: ai ? "row" : "row-reverse", alignItems: "flex-start", gap: 10 }}>
            {ai ? <Image source={require("../../assets/robot-chat.png")} style={{ width: 40, height: 40 }} accessible={false} />
              : <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "#e4dcfb" }}><Icon name="person" size={22} color={PURPLE} /></View>}
            <View style={{ flexShrink: 1, maxWidth: "76%", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, backgroundColor: ai ? "#d9e8fd" : "#ebe5fc" }}>
              <T style={{ fontSize: 16, lineHeight: 23 }}>{line.content}</T>
              {line.translation && <T size="small" color={colors.text2}>{line.translation}</T>}
            </View>
            {second !== null && <T size="small" maxFontSizeMultiplier={1.1} color={colors.muted} style={{ fontSize: 13, [ai ? "marginLeft" : "marginRight"]: "auto", fontVariant: ["tabular-nums"] }}>{clock(second)}</T>}
          </View>
        );
      })}
    </View>
  );
}

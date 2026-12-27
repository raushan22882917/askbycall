import { router } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { LANGUAGES, setReminder, day, type Language, type Overview, type Reminder } from "@/lib/assistant";
import type { Problem } from "@/lib/api";
import { colors, Notice, Quiet, Rule, T } from "./ui";

export const Back = ({ children }: { children?: React.ReactNode }) => (
  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
    <Quiet text="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={{ paddingHorizontal: 0 }} />
    {children}
  </View>
);

export function Trouble({ problem }: { problem: Problem | null }) {
  return (
    <>
      <Notice text={problem?.message} />
      {problem?.fields.microphone && <Quiet text="Open settings" onPress={() => Linking.openSettings()} />}
    </>
  );
}

export const STATUS = { done: ["All answered", colors.success], partly: ["Partly answered", colors.warning], not_done: ["Not answered", colors.error], no_answer: ["No answer", colors.error] } as const;

export function Reminders({ list, open }: { list: (Pick<Reminder, "id" | "content" | "due_on"> & { late?: boolean | null; done?: boolean; session_id?: string })[]; open?: boolean }) {
  const [changed, setChanged] = useState<Record<string, boolean>>({});
  return (
    <View>
      {list.map((item) => {
        const done = changed[item.id] ?? item.done ?? false;
        const set = () => {
          setChanged({ ...changed, [item.id]: !done });
          setReminder(item.id, !done).catch(() => setChanged((all) => ({ ...all, [item.id]: done })));
        };
        return (
          <View key={item.id}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={item.content} onPress={set} hitSlop={4} style={{ width: 44, height: 56, justifyContent: "center" }}>
                <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: colors.primary, alignItems: "center", justifyContent: "center", backgroundColor: done ? colors.primary : colors.input }}>
                  {done && <T size="small" color={colors.white} style={{ lineHeight: 20 }}>✓</T>}
                </View>
              </Pressable>
              <Pressable disabled={!open || !item.session_id} onPress={() => router.push({ pathname: "/assistant/details/[id]", params: { id: item.session_id! } })} style={{ flex: 1, paddingVertical: 12 }}>
                <T color={done ? colors.muted : colors.text} style={done && { textDecorationLine: "line-through" }}>{item.content}</T>
                {item.due_on && <T size="small" color={item.late && !done ? colors.errorText : colors.text2}>{item.late && !done ? `Late, ${day(item.due_on)}` : day(item.due_on)}</T>}
              </Pressable>
            </View>
            <Rule />
          </View>
        );
      })}
    </View>
  );
}

export function Choice<V extends string>({ label, value, options, onChange, fit }: { /** Each box is as wide as its words. */ fit?: boolean; label: string; value: V; options: readonly (readonly [V, string])[]; onChange: (value: V) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <T size="strong">{label}</T>
      <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {options.map(([key, text]) => (
          <Pressable key={key} accessibilityRole="radio" accessibilityLabel={`${label}: ${text}`} accessibilityState={{ checked: key === value }} onPress={() => onChange(key)}
            style={{ ...(fit ? {} : options.length > 3 ? { minWidth: "31%" } : { flexGrow: 1 }), minHeight: 48, paddingHorizontal: options.length > 3 && !fit ? 4 : 12, paddingVertical: 10, borderRadius: 16, borderWidth: 1, alignItems: "center", justifyContent: "center", borderColor: key === value ? colors.primary : colors.border, backgroundColor: key === value ? colors.primary : colors.input }}>
            <T size="strong" color={key === value ? colors.white : colors.text}>{text}</T>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export const LanguageChoice = (props: { label: string; value: Language; onChange: (value: Language) => void }) => <Choice {...props} options={LANGUAGES} />;

export function Plans({ tasks }: { tasks: Overview["tasks"] }) {
  return (
    <View>
      {tasks.map((task) => (
        <Pressable key={task.id} accessibilityRole="button" onPress={() => router.push({ pathname: "/assistant/task/[id]", params: { id: task.id } })} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
          <View style={{ paddingVertical: 12 }}><T size="strong">{task.contact}</T><T numberOfLines={2} color={colors.text2}>{task.request}</T>{!!task.when && <T size="small" color={colors.primary}>Call on {task.when}</T>}</View>
          <Rule />
        </Pressable>
      ))}
    </View>
  );
}

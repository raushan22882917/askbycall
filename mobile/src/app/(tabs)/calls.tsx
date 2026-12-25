import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Choice } from "@/components/Assistant";
import { CallCard, isMissed } from "@/components/CallCard";
import { box } from "@/components/Flow";
import { Icon, type IconName } from "@/components/Icon";
import { Button, colors, Notice, Page, Quiet, T, Waiting } from "@/components/ui";
import { recently, type SessionRow } from "@/lib/assistant";
import { useOverview } from "@/lib/useOverview";

const SHOW = { all: "All Calls", incoming: "Incoming", outgoing: "Outgoing", missed: "Missed" };
type Show = keyof typeof SHOW;
const ICONS: Record<Show, [IconName, string] | null> = { all: null, incoming: ["in", "#0f7a4c"], outgoing: ["out", colors.primary], missed: ["missed", "#c9303c"] };
const EMPTY: Record<Show, string> = { all: "Your calls and their reports will be here.", incoming: "Calls the AI answers for you will be here.", outgoing: "Calls the AI makes for you will be here.", missed: "Calls where nobody spoke will be here." };
type Time = "any" | "today" | "week";
type Result = "any" | "done" | "open";

const isDone = (row: SessionRow) => !!row.summary && !isMissed(row) && (row.kind === "incoming" || row.status === "done");
const startOfDay = (days = 0) => new Date().setHours(0, 0, 0, 0) - days * 86_400_000;
const digits = (text: string) => text.replace(/\D/g, "");

/** Finds words in any order, and numbers however they are written. */
function matches(row: SessionRow, search: string) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const text = [row.contact, row.caller, row.phone, row.about, row.summary].join(" ").toLowerCase();
  const number = digits(search);
  return words.every((word) => text.includes(word)) || (number.length >= 3 && /^[\d\s+()-]+$/.test(search) && digits(row.phone ?? "").includes(number));
}

/** "Today, 25 Dec" and its calls, newest first. */
function byDay(rows: SessionRow[]) {
  const days = new Map<string, SessionRow[]>();
  for (const row of rows) {
    const date = new Date(row.started_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    const near = recently(row.started_at).split(",")[0];
    const name = near === date ? date : `${near}, ${date}`;
    days.set(name, [...(days.get(name) ?? []), row]);
  }
  return [...days];
}

export default function Calls() {
  const { show: asked } = useLocalSearchParams<{ show?: Show }>();
  const { all, trouble, pulling, pull } = useOverview();
  const [show, setShow] = useState<Show>(asked ?? "all");
  const [last, setLast] = useState(asked);
  const [search, setSearch] = useState("");
  const [cleared, setCleared] = useState(0);
  const [filters, setFilters] = useState(false);
  const [time, setTime] = useState<Time>("any");
  const [result, setResult] = useState<Result>("any");
  if (asked !== last) {
    setLast(asked);
    setShow(asked ?? "all");
  }
  const narrowed = time !== "any" || result !== "any";
  const clear = () => { setSearch(""); setCleared(cleared + 1); setTime("any"); setResult("any"); };
  const from = time === "today" ? startOfDay() : time === "week" ? startOfDay(6) : 0;
  const rows = (all?.sessions ?? []).filter((row) =>
    (show === "all" || (show === "missed" ? isMissed(row) : row.kind === show)) && Date.parse(row.started_at) >= from
    && (result === "any" || isDone(row) === (result === "done")) && matches(row, search));
  const waiting = all?.reminders.length ?? 0;

  return (
    <Page bar refresh={<RefreshControl refreshing={pulling} tintColor={colors.primary} onRefresh={pull} />}>
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52 }}>
          <Image source={require("../../../assets/emblem.png")} style={{ width: 44, height: 44, marginLeft: -4 }} accessible={false} />
          <T size="heading" maxFontSizeMultiplier={1.2} style={{ flex: 1 }}><T size="heading" maxFontSizeMultiplier={1.2} color={colors.primary}>Ask</T>ByCall</T>
          <Pressable accessibilityRole="button" accessibilityLabel={waiting ? `Things to do, ${waiting}` : "Things to do"} onPress={() => router.navigate({ pathname: "/tasks", params: { show: "follow" } })} style={look.round}>
            <Icon name="bell" color={colors.text} size={22} />{waiting > 0 && <View style={[look.dot, { top: 11, right: 12 }]} />}
          </Pressable>
        </View>
        <T size="title">Call History</T>
        <T color={colors.text2} style={{ fontSize: 16 }}>All your AI calls, incoming and outgoing.</T>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingVertical: 4 }}>
        {(Object.keys(SHOW) as Show[]).map((key) => {
          const on = key === show, icon = ICONS[key];
          return (
            <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={SHOW[key]} onPress={() => setShow(key)} style={[look.chip, on && look.on]}>
              {icon && <Icon name={icon[0]} size={16} color={on ? colors.white : icon[1]} />}
              <T size="strong" maxFontSizeMultiplier={1.2} color={on ? colors.white : colors.text} style={{ fontSize: 14, lineHeight: 20 }}>{SHOW[key]}</T>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={look.search}>
          <Icon name="search" size={20} color={colors.text2} />
          <TextInput key={cleared} accessibilityLabel="Search calls" placeholder="Search name, number or task" placeholderTextColor={colors.muted} maxFontSizeMultiplier={1.3} autoCorrect={false} returnKeyType="search" onChangeText={setSearch} style={look.typed} />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={narrowed ? "Filters, on" : "Filters"} accessibilityState={{ expanded: filters }} onPress={() => setFilters(!filters)} style={[look.filter, filters && { backgroundColor: "#cfe2fd" }]}>
          <Icon name="filter" size={22} />{narrowed && <View style={[look.dot, { top: 8, right: 8, backgroundColor: colors.primary }]} />}
        </Pressable>
      </View>
      {filters && (
        <View style={[box.card, { gap: 16 }]}>
          <Choice label="Time" value={time} onChange={setTime} options={[["any", "Any"], ["today", "Today"], ["week", "7 days"]]} />
          <Choice label="Result" value={result} onChange={setResult} options={[["any", "Any"], ["done", "Completed"], ["open", "Open"]]} />
          <Quiet text="Clear filters" disabled={!narrowed} onPress={() => { setTime("any"); setResult("any"); }} style={{ alignSelf: "flex-start", paddingHorizontal: 0 }} />
        </View>
      )}

      <Notice text={trouble} />
      {!all ? !trouble && <Waiting /> : rows.length ? byDay(rows).map(([day, calls]) => (
        <View key={day} style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
            <T size="strong" accessibilityRole="header">{day}</T><T size="small" color={colors.text2} style={{ lineHeight: 25 }}>{calls.length === 1 ? "1 call" : `${calls.length} calls`}</T>
          </View>
          {calls.map((row) => <CallCard key={row.id} row={row} />)}
        </View>
      )) : (
        <View style={[box.card, { gap: 12 }]}>
          <T color={colors.text2}>{search.trim() || narrowed ? "No call matches this." : EMPTY[show]}</T>
          {(!!search.trim() || narrowed) && <Button text="Show all" color={colors.bg2} on={colors.primary} onPress={clear} />}
        </View>
      )}
    </Page>
  );
}

const SOFT = "0 4px 14px rgba(41, 68, 136, 0.08)";
const look = StyleSheet.create({
  round: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: colors.card, boxShadow: SOFT },
  dot: { position: "absolute", width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: colors.card, backgroundColor: colors.error },
  chip: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 13, borderRadius: 24, backgroundColor: colors.card, boxShadow: SOFT },
  on: { backgroundColor: colors.primary, experimental_backgroundImage: "linear-gradient(145deg, #2f86f6 0%, #1d65e5 70%)" },
  search: { flex: 1, minHeight: 52, flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.input },
  typed: { flex: 1, minHeight: 50, paddingVertical: 8, paddingRight: 12, fontFamily: "Anek", fontSize: 16, color: colors.text },
  filter: { width: 52, height: 52, borderRadius: 14, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", backgroundColor: colors.input },
});

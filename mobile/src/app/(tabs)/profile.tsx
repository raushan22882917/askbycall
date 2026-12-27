import { router, type Href } from "expo-router";
import { useState } from "react";
import { Alert, Image, RefreshControl, StyleSheet, View } from "react-native";
import { box } from "@/components/Flow";
import { Icon, type IconName } from "@/components/Icon";
import { Bell } from "@/components/Top";
import { credit, useWallet } from "@/components/WalletCard";
import { Press } from "@/components/Motion";
import { colors, Notice, Page, Rule, T, Waiting } from "@/components/ui";
import { explain, logOut } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useOverview } from "@/lib/useOverview";
import Ring from "../../../modules/ring";
import SimCalls from "../../../modules/simcalls";

const PER_DAY = 40; // The same number as on the server, in src/lib/agents/sessions.ts.
const edit = () => router.push("/account/edit");

export default function Profile() {
  const { me, leave } = useSession();
  const { all, pulling, pull } = useOverview();
  const wallet = useWallet();
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState("");
  // The time of the last reading, so the count does not change while the page is open.
  const [dayAgo] = useState(() => Date.now() - 86_400_000);
  const used = all?.sessions.filter((row) => Date.parse(row.started_at) > dayAgo).length;

  const askOut = () =>
    Alert.alert("Log out?", SimCalls?.isForwarded() ? "Your missed calls still go to the AI, but it will not know they are yours. To stop that, first switch it off in My Calls." : "Your calls stay in your account. The list of calls on your SIM is removed from this phone.", [
      { text: "Stay", style: "cancel" },
      { text: "Log out", style: "destructive", onPress: () => { setBusy(true); logOut().then(() => leave()).catch((error) => { setTrouble(explain(error).message); setBusy(false); }); } },
    ]);

  const rows: [IconName, string, Href, string?][] = [
    ["call", "My Calls", "/assistant/number", SimCalls?.isForwarded() ? "On" : undefined],
    ...(SimCalls ? [["sim", "My SIM", "/account/sim", me?.sim?.name.split(",")[0] || undefined] as [IconName, string, Href, string?]] : []),
    ["rupee", "Wallet & Usage", "/account/wallet", wallet ? credit(wallet) : undefined],
    ["note", "Knowledge Base", "/assistant/knowledge"],
    ["robot", "AI Receptionist Settings", { pathname: "/assistant/incoming", params: { change: "yes" } }],
    ["chat", "What Callers Hear Now", "/assistant/status", all?.settings.status?.text],
    ...(SimCalls?.isPossible() ? [["in", "Calls on Your SIM", "/assistant/simcalls", SimCalls.isOn() ? "On" : "Off"] as [IconName, string, Href, string]] : []),
    ...(Ring ? [["bell", "Ring Me When Done", "/account/ring", Ring.isOn() ? "On" : "Off"] as [IconName, string, Href, string]] : []),
    ["translate", "Name, Voice & Language", "/account/edit"],
    ["shield", "Privacy & Security", "/account/privacy"],
    ["help", "Help & Support", "/account/help"],
  ];
  return (
    <Page bar refresh={<RefreshControl refreshing={pulling} tintColor={colors.primary} onRefresh={pull} />}>
      <View>
        <Image source={require("../../../assets/home-wave.png")} style={look.wave} resizeMode="stretch" accessible={false} />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52 }}>
          <T size="title" style={{ flex: 1 }}>Profile</T>
          <Bell waiting={all?.reminders.length ?? 0} />
        </View>
        {!me ? <Waiting /> : (
          <View style={{ alignItems: "center", gap: 2, paddingTop: 4 }}>
            <Press accessibilityRole="button" accessibilityLabel="Change your name" onPress={edit} style={look.face}>
              <T maxFontSizeMultiplier={1} color={colors.primary} style={{ fontFamily: "Anek-SemiBold", fontSize: 48, lineHeight: 64 }}>{[...me.first_name][0]?.toUpperCase()}</T>
              <View style={look.pen}><Icon name="edit" size={18} color={colors.white} /></View>
            </Press>
            <T size="heading" style={{ marginTop: 8, textAlign: "center" }}>{me.first_name}</T>
            <T size="small" color={colors.text2} style={{ textAlign: "center" }}>{me.email}</T>
          </View>
        )}
      </View>

      <View accessible style={[box.card, look.plan]}>
        <View style={[look.icon, { width: 48, height: 48, borderRadius: 24 }]}><Icon name="sparkle" /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <T size="strong">Your AI calls today</T>
          <T size="small" color={colors.text2}>{used == null ? `Up to ${PER_DAY} AI calls a day` : `${Math.min(used, PER_DAY)} of ${PER_DAY} AI calls used in the last 24 hours`}</T>
          <View style={look.track}><View style={[look.fill, { width: `${Math.min(100, ((used ?? 0) / PER_DAY) * 100)}%` }]} /></View>
        </View>
      </View>

      <View style={[box.card, { paddingVertical: 4 }]}>
        {rows.map(([icon, text, to, tag], i) => (
          <View key={text}>
            {i > 0 && <View style={{ marginLeft: 56 }}><Rule color={colors.bg2} /></View>}
            <Press accessibilityRole="button" accessibilityLabel={tag ? `${text}, ${tag}` : text} onPress={() => router.push(to)} style={look.row}>
              <View style={look.icon}><Icon name={icon} size={22} /></View>
              <T maxFontSizeMultiplier={1.4} style={{ flex: 1 }}>{text}</T>
              {!!tag && <View style={[look.tag, tag === "Off" && { backgroundColor: colors.bg2 }]}><T size="strong" maxFontSizeMultiplier={1.2} numberOfLines={1} color={tag === "Off" ? colors.text2 : "#0f7a4c"} style={{ fontSize: 13, lineHeight: 18 }}>{tag}</T></View>}
              <Icon name="chevron" size={18} color={colors.text2} />
            </Press>
          </View>
        ))}
      </View>

      <Notice text={trouble} />
      <Press accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={askOut} style={look.out}>
        <Icon name="logout" size={22} color={colors.errorText} /><T size="strong" color={colors.errorText}>{busy ? "Please wait" : "Log Out"}</T>
      </Press>
    </Page>
  );
}

const look = StyleSheet.create({
  wave: { position: "absolute", right: -20, top: 70, width: "73%", height: 110 },
  face: { width: 112, height: 112, borderRadius: 56, borderWidth: 4, borderColor: colors.white, alignItems: "center", justifyContent: "center", backgroundColor: "#d5e4fc", boxShadow: "0 6px 18px rgba(41, 68, 136, 0.16)" },
  pen: { position: "absolute", right: -6, bottom: -2, width: 36, height: 36, borderRadius: 18, borderWidth: 3, borderColor: colors.white, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary },
  plan: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 2, borderColor: colors.white },
  track: { height: 6, marginTop: 6, borderRadius: 3, overflow: "hidden", backgroundColor: colors.bg2 },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
  row: { minHeight: 56, paddingVertical: 6, flexDirection: "row", alignItems: "center", gap: 12 },
  icon: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: "#dceafe" },
  tag: { maxWidth: 120, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, backgroundColor: "#d3f2e5" },
  out: { minHeight: 56, borderRadius: 28, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: "#fde4e7" },
});

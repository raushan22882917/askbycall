import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, BackHandler, Linking, Modal, PermissionsAndroid, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getRecordingPermissionsAsync } from "expo-audio";
import { logOut } from "@/lib/api";
import { allowMicrophone } from "@/lib/microphone";
import { useSession } from "@/lib/session";
import SimCalls from "../../modules/simcalls";
import { Icon, type IconName } from "./Icon";
import { Forward } from "./Intro";
import { colors, Must, Notice, Quiet, T } from "./ui";

type Need = { icon: IconName; name: string; why: string; has: () => Promise<boolean>; ask: () => Promise<boolean>; settings: () => Promise<unknown> };

const NOTICES = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
const CONTACTS = PermissionsAndroid.PERMISSIONS.READ_CONTACTS;
const microphone: Need = {
  icon: "mic", name: "Microphone", why: "The AI hears you only when you tap to speak, or during a call that you start in the app.",
  has: async () => (await getRecordingPermissionsAsync()).granted, ask: allowMicrophone, settings: () => Linking.openSettings(),
};
const simCalls: Need = {
  icon: "in", name: "Caller ID & spam app", why: "Lets AskByCall see who is calling your SIM, so your AI knows the call is yours. Choose AskByCall, then Set as default. It does not answer or record calls.",
  has: async () => !!SimCalls?.isOn(), ask: async () => !!(await SimCalls?.turnOn()), settings: () => Linking.sendIntent("android.settings.MANAGE_DEFAULT_APPS_SETTINGS"),
};
const contacts: Need = {
  icon: "person", name: "Contacts", why: "Android hides calls from your saved contacts without this. The app does not read their names.",
  has: () => PermissionsAndroid.check(CONTACTS), ask: async () => (await PermissionsAndroid.request(CONTACTS)) === "granted", settings: () => Linking.openSettings(),
};
const notices: Need = {
  icon: "bell", name: "Notifications", why: "During a call, offers to add your AI to it.",
  has: () => PermissionsAndroid.check(NOTICES), ask: async () => (await PermissionsAndroid.request(NOTICES)) === "granted", settings: () => Linking.openSettings(),
};

/** What a connected number needs on this phone. Older phones have fewer of these. */
const connected = () => [...(SimCalls?.isPossible() ? [simCalls] : []), ...(Platform.OS === "android" && Platform.Version >= 33 ? [notices] : [])];

/** Which of them the phone allows already, and a way to ask for the rest, one after the other. */
export function useNeeds(needs: Need[]) {
  const [has, setHas] = useState<boolean[] | null>(null); // Nothing is shown until the phone has answered.
  const [asking, setAsking] = useState(false);
  const [refused, setRefused] = useState<Need | null>(null);
  const busy = useRef(false);

  const check = useCallback(() => Promise.all(needs.map((need) => need.has().catch(() => false))).then(setHas), [needs]);
  useEffect(() => {
    void check();
    // The person may come back from the phone's settings, where they allowed or took back something.
    const back = AppState.addEventListener("change", (state) => { if (state === "active" && !busy.current) void check(); });
    return () => back.remove();
  }, [check]);

  async function allow() {
    busy.current = true;
    setAsking(true);
    // After a refusal Android may not ask again, so the second tap opens its settings.
    if (refused) {
      await refused.settings().catch(() => Linking.openSettings()).catch(() => {});
      setRefused(null);
    } else {
      for (const need of needs) {
        if (await need.has().catch(() => false)) continue;
        if (!(await need.ask().catch(() => false))) {
          setRefused(need);
          break;
        }
      }
      await check();
    }
    busy.current = false;
    setAsking(false);
  }

  return { has, asking, refused, ask: allow };
}

export const Needs = ({ needs, has, refused, cards }: { needs: Need[]; has: boolean[] | null; refused: Need | null; cards?: boolean }) => (
  <View style={{ gap: cards ? 10 : 16 }}>
    {has && needs.map((need, i) => (
      <View key={need.name} accessible accessibilityLabel={`${need.name}, ${cards && !has[i] ? (need === microphone ? "required, " : "optional, ") : ""}${has[i] ? "allowed" : "not allowed yet"}. ${need.why}`} style={[{ flexDirection: "row", gap: 12 }, cards && look.card, cards && has[i] && { alignItems: "center" }]}>
        <View style={[look.icon, has[i] && { backgroundColor: "#d3f2e5" }]}><Icon name={has[i] ? "tick" : need.icon} size={22} color={has[i] ? "#0f7a4c" : colors.primary} /></View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 8 }}><T size="strong">{need.name}</T>{cards && !has[i] && <Must yes={need === microphone} />}</View>
          <T size="small" color={colors.text2}>{has[i] ? "Allowed" : need.why}</T>
        </View>
      </View>
    ))}
    <Notice text={refused && `${refused.name} is not allowed yet. Open your phone’s settings and allow it for AskByCall.`} />
  </View>
);

function Allow({ title, text, needs, out, onOut, onBack }: { title: string; text: string; needs: Need[]; out: string; onOut: () => void; onBack: () => void }) {
  const edge = useSafeAreaInsets();
  const { has, asking, refused, ask } = useNeeds(needs);
  if (!has || has.every(Boolean)) return null;
  return (
    <Modal transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onBack}>
      <View style={[look.behind, { paddingTop: edge.top + 24 }]}>
        <View accessibilityViewIsModal style={[look.sheet, { paddingBottom: Math.max(edge.bottom, 12) + 8 }]}>
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 16, paddingBottom: 4 }}>
            <View style={{ gap: 4 }}><T size="heading">{title}</T><T color={colors.text2}>{text}</T></View>
            <Needs needs={needs} has={has} refused={refused} />
          </ScrollView>
          <Forward text={asking ? "Please wait" : refused ? "Open settings" : "Allow"} arrow={false} disabled={asking} onPress={() => void ask()} />
          <Quiet text={out} disabled={asking} onPress={onOut} />
        </View>
      </View>
    </Modal>
  );
}

/** What a new person allows in the setup. The microphone is always the first. */
export const setupNeeds = () => [microphone, ...(SimCalls?.isPossible() ? [simCalls, contacts] : []), ...connected().filter((need) => need === notices)];

const FIRST = [microphone];
/** Without the microphone no AI call can work, so a logged-in person allows it before using the app. */
export function AllowFirst() {
  const { leave } = useSession();
  return <Allow title="Allow AskByCall to work" text="You need to allow this before you can use the app." needs={FIRST} out="Log out" onOut={() => void logOut().then(() => leave()).catch(() => leave())} onBack={() => BackHandler.exitApp()} />;
}

/** A connected number is used only after the phone allows what belongs to it. */
export function AllowConnected({ out, onOut }: { out: string; onOut: () => void }) {
  const [needs] = useState(connected);
  return <Allow title="Your number is connected" text="Allow these to use your AI Receptionist on this phone." needs={needs} out={out} onOut={onOut} onBack={onOut} />;
}

const look = StyleSheet.create({
  behind: { flex: 1, justifyContent: "flex-end", alignItems: "center", backgroundColor: "rgba(20, 33, 61, 0.5)" },
  sheet: { width: "100%", maxWidth: 640, maxHeight: "100%", gap: 12, paddingTop: 24, paddingHorizontal: 20, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.card },
  card: { padding: 14, borderRadius: 22, backgroundColor: "rgba(255, 255, 255, 0.78)", boxShadow: "0 6px 20px rgba(41, 100, 200, 0.08)" },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "#dceafe" },
});

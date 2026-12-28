import { usePathname } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Image, StyleSheet, useWindowDimensions, View, type ViewInstance } from "react-native";
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSession } from "@/lib/session";
import { home, markOffered, setTour, spots, useTour, wasOffered, type Spot } from "@/lib/tour";
import { box } from "./Flow";
import { Icon, type IconName } from "./Icon";
import { Forward } from "./Intro";
import { Press, Rise } from "./Motion";
import { BAR, colors, Quiet, T } from "./ui";

const STEPS: { spot: Spot; icon: IconName; title: string; text: string; /** Lower on the page, so Home may have to scroll. */ inside?: boolean; round: number }[] = [
  { spot: "in", icon: "robot", title: "AI Receptionist", text: "Answers the calls you miss.", inside: true, round: 24 },
  { spot: "out", icon: "out", title: "AI Caller", text: "Say what you need. It makes the call.", inside: true, round: 24 },
  { spot: "wallet", icon: "rupee", title: "Wallet", text: "Your credit for AI calls.", inside: true, round: 24 },
  { spot: "add", icon: "plus", title: "Create a task", text: "Start a call from here, any time.", round: 36 },
  { spot: "calls", icon: "call", title: "Calls", text: "Read what was said in every call.", round: 22 },
  { spot: "profile", icon: "person", title: "Profile", text: "Change your voice, language and privacy.", round: 22 },
];

type Place = { x: number; y: number; width: number; height: number };
const EDGE = 1600; // The dark part is the border of the hole, so it must reach past every screen.
const ROOM = 6;

const measure = (view: ViewInstance) => new Promise<Place>((done) => view.measureInWindow((x, y, width, height) => done({ x, y, width, height })));
const wait = (time: number) => new Promise((done) => setTimeout(done, time));

/** The question after the setup, and the tour itself. It lies over Home and points at the real buttons. */
export function Tour() {
  const { me } = useSession();
  const tour = useTour();
  const onHome = usePathname() === "/";
  const id = me?.id;

  // Home needs a moment to fill itself before the question comes.
  useEffect(() => {
    if (!id || !onHome || tour !== "off" || wasOffered(id)) return;
    const soon = setTimeout(() => setTour("ask"), 900);
    return () => clearTimeout(soon);
  }, [id, onHome, tour]);
  useEffect(() => { if (tour !== "off" && id) markOffered(id); }, [tour, id]);
  // Logging out in the middle must not leave the tour open for the next person.
  useEffect(() => () => setTour("off"), []);

  if (tour === "off" || !onHome) return null;
  return tour === "ask" ? <Question /> : <Steps />;
}

function useBack(work: () => void) {
  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => { work(); return true; });
    return () => back.remove();
  }, [work]);
}

const close = () => setTour("off");

function Question() {
  const edge = useSafeAreaInsets();
  useBack(close);
  return (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, look.dark, { justifyContent: "flex-end", padding: 16, paddingBottom: Math.max(edge.bottom, 16) + 8 }]} onStartShouldSetResponder={() => true}>
      <Rise style={look.ask}>
        <Image source={require("../../assets/robot-in.png")} style={{ width: 171, height: 120 }} accessible={false} />
        <T size="heading" style={{ textAlign: "center" }}>Take a quick tour?</T>
        <T color={colors.text2} style={{ textAlign: "center" }}>See the main buttons in under a minute.</T>
        <View style={{ alignSelf: "stretch", marginTop: 12, gap: 4 }}>
          <Forward text="Start the tour" onPress={() => setTour("on")} />
          <Quiet text="Not now" onPress={close} />
        </View>
      </Rise>
    </View>
  );
}

function Steps() {
  const edge = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const back = useRef<ViewInstance>(null);
  const [list] = useState(() => STEPS.filter((step) => spots.has(step.spot))); // The wallet is missing without internet.
  const [at, setAt] = useState(0);
  const [place, setPlace] = useState<Place | null>(null);
  const step = list[at];
  const x = useSharedValue(0), y = useSharedValue(0), w = useSharedValue(0), h = useSharedValue(0);
  const seen = useRef(false);

  useEffect(() => {
    let stop = false;
    void (async () => {
      const view = step && spots.get(step.spot);
      if (!view || !back.current) return close();
      const mine = await measure(back.current);
      let found = await measure(view);
      if (step.inside) {
        const top = edge.top + 72, end = mine.height - BAR - edge.bottom - 12;
        if (found.y - mine.y < top || found.y - mine.y + found.height > end) {
          home.list?.scrollTo({ y: Math.max(0, home.at + found.y - mine.y - top), animated: false });
          await wait(80);
          found = await measure(view);
        }
      }
      if (stop) return;
      if (!found.width || !found.height) return close();
      const next = { x: found.x - mine.x - ROOM, y: found.y - mine.y - ROOM, width: found.width + 2 * ROOM, height: found.height + 2 * ROOM };
      const move = { duration: seen.current ? 280 : 0, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System };
      x.set(withTiming(next.x, move));
      y.set(withTiming(next.y, move));
      w.set(withTiming(next.width, move));
      h.set(withTiming(next.height, move));
      seen.current = true;
      setPlace(next);
    })();
    return () => { stop = true; };
  }, [step, edge.top, edge.bottom, width, height, x, y, w, h]);

  const before = useCallback(() => { if (at) setAt(at - 1); else close(); }, [at]);
  useBack(before);
  const hole = useAnimatedStyle(() => ({ left: x.get() - EDGE, top: y.get() - EDGE, width: w.get() + 2 * EDGE, height: h.get() + 2 * EDGE }));
  if (!step) return null;

  const last = at === list.length - 1;
  const under = !!place && place.y + place.height / 2 < height / 2;
  return (
    <View ref={back} collapsable={false} accessibilityViewIsModal style={[StyleSheet.absoluteFill, { overflow: "hidden" }]} onStartShouldSetResponder={() => true}>
      {place && (
        <>
          <Animated.View pointerEvents="none" style={[look.hole, { borderRadius: EDGE + step.round }, hole]} />
          <View style={[look.place, under ? { top: place.y + place.height + 14 } : { bottom: height - place.y + 14 }]}>
            <Rise key={step.spot} style={look.tip}>
              <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`Step ${at + 1} of ${list.length}. ${step.title}. ${step.text}`} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View style={box.badge}><Icon name={step.icon} /></View>
                <View style={{ flex: 1 }}><T size="strong" maxFontSizeMultiplier={1.3} style={{ fontSize: 19 }}>{step.title}</T><T maxFontSizeMultiplier={1.3} color={colors.text2}>{step.text}</T></View>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                {list.map((one, i) => <View key={one.spot} style={{ width: i === at ? 20 : 7, height: 7, borderRadius: 4, backgroundColor: i === at ? colors.primary : "#c3dcfb" }} />)}
                <View style={{ flex: 1 }} />
                {!last && <Quiet text="Skip" label="Skip the tour" onPress={close} style={{ paddingHorizontal: 14 }} />}
                <Press accessibilityRole="button" accessibilityLabel={last ? "Finish the tour" : "Next step"} onPress={() => (last ? close() : setAt(at + 1))} style={look.next}>
                  <T size="strong" maxFontSizeMultiplier={1.2} color={colors.white}>{last ? "Done" : "Next"}</T>
                </Press>
              </View>
            </Rise>
          </View>
        </>
      )}
    </View>
  );
}

const DARK = "rgba(20, 33, 61, 0.62)";
const look = StyleSheet.create({
  dark: { backgroundColor: DARK },
  ask: { width: "100%", maxWidth: 440, alignSelf: "center", alignItems: "center", gap: 4, padding: 20, borderRadius: 28, backgroundColor: colors.card },
  hole: { position: "absolute", borderWidth: EDGE, borderColor: DARK },
  place: { position: "absolute", left: 16, right: 16, alignItems: "center" },
  tip: { width: "100%", maxWidth: 440, gap: 12, padding: 16, borderRadius: 24, backgroundColor: colors.card },
  next: { minHeight: 48, minWidth: 92, paddingHorizontal: 20, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary },
});

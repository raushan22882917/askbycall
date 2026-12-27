import { useFonts } from "expo-font";
import { router, Stack, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AppState } from "react-native";
import { AllowFirst } from "@/components/Allow";
import { ChooseVoice } from "@/components/ChooseVoice";
import { Onboarding } from "@/components/Onboarding";
import { colors } from "@/components/ui";
import { keepCalendarFresh } from "@/lib/calendar";
import { SessionProvider, useSession } from "@/lib/session";

SplashScreen.preventAutoHideAsync();

function Screens() {
  const { state, me } = useSession();
  const [fonts, failed] = useFonts({
    Anek: require("../../assets/AnekDevanagari-Regular.ttf"),
    "Anek-SemiBold": require("../../assets/AnekDevanagari-SemiBold.ttf"),
  });
  const ready = state !== "loading" && (fonts || !!failed);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  useEffect(() => {
    if (state !== "in") return;
    void keepCalendarFresh();
    const front = AppState.addEventListener("change", (now) => { if (now === "active") void keepCalendarFresh(); });
    return () => front.remove();
  }, [state]);

  // Logged-out people see only these screens, and logged-in people never do.
  // Expo's Stack.Protected is not used: it changes the page without a focus event, so the new page stays empty.
  const first: string = useSegments()[0] ?? "";
  const outside = first === "welcome" || first === "with-email";
  useEffect(() => {
    if (!ready || outside === (state === "out")) return;
    if (router.canDismiss()) router.dismissAll();
    router.replace(state === "out" ? "/welcome" : "/");
  }, [ready, outside, state]);
  if (!ready) return null;
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      {state === "in" && !outside && (me?.set_up === false ? <Onboarding /> : me?.ai_voice === null ? <ChooseVoice /> : <AllowFirst />)}
    </>
  );
}

export default function Layout() {
  return (
    <SessionProvider>
      <Screens />
    </SessionProvider>
  );
}

import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from "expo-audio";
import { AppState } from "react-native";

let asking = false;

/** Asks for the microphone only when it is not allowed yet. */
export async function allowMicrophone() {
  if ((await getRecordingPermissionsAsync()).granted) return true;
  asking = true;
  try {
    return (await requestRecordingPermissionsAsync()).granted;
  } finally {
    asking = false;
  }
}

/** Runs when the person leaves the app. Android also reports that for its own microphone question, which must not end a call. */
export const onLeave = (then: () => void) => AppState.addEventListener("change", (state) => { if (state === "background" && !asking) then(); });

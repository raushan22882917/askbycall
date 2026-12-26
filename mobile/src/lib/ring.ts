import { PermissionsAndroid, Platform } from "react-native";
import Ring from "../../modules/ring";
import { SERVER } from "./api";
import { newRingKey } from "./assistant";

/** Lets the phone ring when the AI has a result. False when the person does not allow notices, or on phones that cannot do it. */
export async function letItRing() {
  if (!Ring) return false;
  if (Platform.OS === "android" && Platform.Version >= 33 && (await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS)) !== "granted") return false;
  if (!Ring.isOn()) Ring.turnOn(SERVER, await newRingKey());
  return true;
}

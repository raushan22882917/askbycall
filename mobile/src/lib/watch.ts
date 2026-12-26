import { PermissionsAndroid } from "react-native";
import SimCalls from "../../modules/simcalls";
import { SERVER } from "./api";
import { newRingKey } from "./assistant";

/**
 * Everyone forwards calls to the same AI number. So this phone tells our server who is ringing it, and the AI knows whose call it gets.
 * Returns what is still missing, or an empty text when all is ready.
 */
export async function letItTell() {
  if (!SimCalls?.isPossible()) return "This phone cannot do this. It needs Android 10 or newer.";
  if (!SimCalls.isOn() && !(await SimCalls.turnOn().catch(() => false))) return "Choose AskByCall as the caller ID app. Without it, the AI cannot know that a call is for you.";
  const contacts = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_CONTACTS).catch(() => "denied");
  if (contacts !== "granted") return "Allow contacts for AskByCall. Android hides calls from your saved contacts without it. The app does not read their names.";
  if (!SimCalls.isTelling()) SimCalls.tell(SERVER, await newRingKey());
  return "";
}

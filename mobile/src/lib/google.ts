import { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } from "@react-native-google-signin/google-signin";
import { Platform } from "react-native";
import ids from "../../google.json";
import { Problem } from "./api";

/** False until the owner's Google client IDs are in google.json. Android needs only the server's ID; iPhone needs its own too. */
export const googleReady = !!ids.web && (Platform.OS === "android" || !!ids.ios);
if (googleReady) GoogleSignin.configure({ webClientId: ids.web, iosClientId: ids.ios || undefined });

/** Opens Google's own login. Returns a proof for our server, or null if the person closed it. */
export async function askGoogle(): Promise<string | null> {
  try {
    await GoogleSignin.hasPlayServices();
    // Forget the last account first, so Google always asks which one to use.
    await GoogleSignin.signOut();
    const answer = await GoogleSignin.signIn();
    if (!isSuccessResponse(answer)) return null;
    if (answer.data.idToken) return answer.data.idToken;
  } catch (error) {
    const code = isErrorWithCode(error) ? error.code : "";
    if (code === statusCodes.SIGN_IN_CANCELLED || code === statusCodes.IN_PROGRESS) return null;
    if (code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) throw new Problem("Google login needs Google Play services on this phone. Please use your email.");
    if (__DEV__) console.warn("Google login:", error);
  }
  throw new Problem("Google could not log you in. Please try again, or use your email.");
}

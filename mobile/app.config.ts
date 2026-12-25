import type { ConfigContext, ExpoConfig } from "expo/config";
import google from "./google.json";

// Google sends the person back to the app on this address, so the app can only be built with it once google.json is filled in.
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  plugins: [
    ...(config.plugins ?? []),
    ...(google.ios ? [["@react-native-google-signin/google-signin", { iosUrlScheme: google.ios.split(".").reverse().join(".") }] as [string, object]] : []),
  ],
});

import { Image } from "react-native";
import { colors } from "./ui";

const FILES = {
  bell: require("../../assets/i-bell.png"), gear: require("../../assets/i-gear.png"), plus: require("../../assets/i-plus.png"), add: require("../../assets/i-add.png"),
  arrow: require("../../assets/i-arrow.png"), chevron: require("../../assets/i-chevron.png"), mic: require("../../assets/i-mic.png"), translate: require("../../assets/icon-translate.png"),
  script: require("../../assets/i-script.png"), calendar: require("../../assets/i-calendar.png"), sparkle: require("../../assets/i-sparkle.png"), in: require("../../assets/i-in.png"),
  out: require("../../assets/i-out.png"), check: require("../../assets/i-check.png"), home: require("../../assets/i-home.png"), call: require("../../assets/i-call.png"), person: require("../../assets/i-person.png"),
  ban: require("../../assets/i-ban.png"), minus: require("../../assets/i-minus.png"), chat: require("../../assets/i-chat.png"), bolt: require("../../assets/i-bolt.png"), note: require("../../assets/i-note.png"),
  info: require("../../assets/i-info.png"), clock: require("../../assets/i-clock.png"), clip: require("../../assets/i-clip.png"), tick: require("../../assets/i-tick.png"),
};
export type IconName = keyof typeof FILES;

export const Icon = ({ name, size = 24, color = colors.primary }: { name: IconName; size?: number; color?: string }) => (
  <Image source={FILES[name]} style={{ width: size, height: size }} tintColor={color} accessible={false} />
);

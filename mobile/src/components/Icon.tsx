import { Image } from "react-native";
import { colors } from "./ui";

const FILES = {
  bell: require("../../assets/i-bell.png"), gear: require("../../assets/i-gear.png"), plus: require("../../assets/i-plus.png"), add: require("../../assets/i-add.png"),
  arrow: require("../../assets/i-arrow.png"), chevron: require("../../assets/i-chevron.png"), mic: require("../../assets/i-mic.png"), translate: require("../../assets/icon-translate.png"),
  script: require("../../assets/i-script.png"), calendar: require("../../assets/i-calendar.png"), sparkle: require("../../assets/i-sparkle.png"), in: require("../../assets/i-in.png"),
  out: require("../../assets/i-out.png"), check: require("../../assets/i-check.png"), home: require("../../assets/i-home.png"), call: require("../../assets/i-call.png"), person: require("../../assets/i-person.png"),
  ban: require("../../assets/i-ban.png"), minus: require("../../assets/i-minus.png"), chat: require("../../assets/i-chat.png"), bolt: require("../../assets/i-bolt.png"), note: require("../../assets/i-note.png"),
  info: require("../../assets/i-info.png"), clock: require("../../assets/i-clock.png"), clip: require("../../assets/i-clip.png"), tick: require("../../assets/i-tick.png"),
  speaker: require("../../assets/i-speaker.png"), mute: require("../../assets/i-mute.png"), keyboard: require("../../assets/i-keyboard.png"), rupee: require("../../assets/i-rupee.png"), hangup: require("../../assets/i-hangup.png"),
  sim: require("../../assets/i-sim.png"), edit: require("../../assets/i-edit.png"), robot: require("../../assets/i-robot.png"), shield: require("../../assets/i-shield.png"), help: require("../../assets/i-help.png"), logout: require("../../assets/i-logout.png"),
  car: require("../../assets/i-car.png"), moon: require("../../assets/i-moon.png"), attach: require("../../assets/i-attach.png"), work: require("../../assets/i-work.png"), student: require("../../assets/i-student.png"), shop: require("../../assets/i-shop.png"), grid: require("../../assets/i-grid.png"), people: require("../../assets/i-people.png"), globe: require("../../assets/i-globe.png"), lock: require("../../assets/i-lock.png"), question: require("../../assets/i-question.png"),
  search: require("../../assets/i-search.png"), filter: require("../../assets/i-filter.png"), share: require("../../assets/i-share.png"), more: require("../../assets/i-more.png"), target: require("../../assets/i-target.png"), tag: require("../../assets/i-tag.png"), download: require("../../assets/i-download.png"), follow: require("../../assets/i-follow.png"), missed: require("../../assets/i-missed.png"), building: require("../../assets/i-building.png"), wave: require("../../assets/i-wave.png"),
};
export type IconName = keyof typeof FILES;

export const Icon = ({ name, size = 24, color = colors.primary }: { name: IconName; size?: number; color?: string }) => (
  <Image source={FILES[name]} style={{ width: size, height: size }} tintColor={color} accessible={false} />
);

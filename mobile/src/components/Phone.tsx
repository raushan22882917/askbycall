import { Image } from "react-native";

export default function Phone({ size, color }: { size: number; color: string }) {
  return <Image source={require("../../assets/splash.png")} style={{ width: size * 1.4, height: size * 1.4, margin: -size * 0.2 }} tintColor={color} accessible={false} />;
}

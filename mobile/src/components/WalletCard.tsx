import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { getWallet, type Wallet } from "@/lib/api";
import { useSession } from "@/lib/session";
import { spot } from "@/lib/tour";
import { rupees } from "@/lib/usage";
import { box } from "./Flow";
import { Icon } from "./Icon";
import { Press } from "./Motion";
import { colors, T } from "./ui";

/** Read again each time the page is opened, because every AI call changes it. Null until the server has answered. */
export function useWallet() {
  const { me } = useSession();
  const ready = !!me && me.set_up !== false;
  const [wallet, setWallet] = useState<Wallet | null>(null);
  useFocusEffect(useCallback(() => {
    if (ready) getWallet().then(setWallet).catch(() => {});
  }, [ready]));
  return wallet;
}

/** The credit, or "Free" while the owner has not switched the wallet on. */
export const credit = (wallet: Wallet) => (wallet.on ? rupees(wallet.balance) : "Free");

/** The wallet on Home. It opens the full page. */
export function WalletCard() {
  const wallet = useWallet();
  if (!wallet) return null;
  const text = !wallet.on ? "You pay nothing for AI calls now" : wallet.low ? "Your credit is used up" : "Your credit for AI calls";
  return (
    <Press ref={spot("wallet")} accessibilityRole="button" accessibilityLabel={`Wallet, ${credit(wallet)}. ${text}`} onPress={() => router.push("/account/wallet")} style={[box.card, { flexDirection: "row", alignItems: "center", gap: 12 }]}>
      <View style={box.badge}><Icon name="rupee" /></View>
      <View style={{ flex: 1 }}>
        <T size="strong">Wallet</T>
        <T size="small" color={wallet.low ? colors.errorText : colors.text2}>{text}</T>
      </View>
      <T size="heading" maxFontSizeMultiplier={1.3} color={wallet.low ? colors.errorText : "#0f7a4c"}>{credit(wallet)}</T>
      <Icon name="chevron" size={18} color={colors.text2} />
    </Press>
  );
}

import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking, StyleSheet, View } from "react-native";
import { box, Flow } from "@/components/Flow";
import { Icon } from "@/components/Icon";
import { Press } from "@/components/Motion";
import { Button, colors, Field, Notice, Quiet, Rule, T, Waiting } from "@/components/ui";
import { addMoney, checkPayment, explain, getWallet, type Wallet, type WalletEntry } from "@/lib/api";
import { FEATURE, inWords, rupees } from "@/lib/usage";

/** Google Play wants its own payment for AI credit, so the Play version shows the wallet but does not sell. */
const SELLS = process.env.EXPO_PUBLIC_STORE !== "play";
const when = (at: string) => new Date(at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const TITLE = { gift: "Welcome gift", recharge: "Money added", refund: "Money sent back" };

function Row({ entry, free }: { entry: WalletEntry; free: boolean }) {
  const [open, setOpen] = useState(false);
  const title = entry.kind === "use" ? (entry.feature && FEATURE[entry.feature]) || "AI work" : TITLE[entry.kind];
  const price = entry.kind === "use" && !entry.amount ? "Free" : rupees(entry.amount);
  const used = inWords(entry.used);
  return (
    <Press accessibilityRole={used.length ? "button" : undefined} accessibilityState={used.length ? { expanded: open } : undefined} accessibilityLabel={`${title}, ${price}, ${when(entry.at)}`} disabled={!used.length} onPress={() => setOpen(!open)} style={{ paddingVertical: 12, gap: 4 }}>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <T size="strong" style={{ flex: 1 }}>{title}</T>
        {!(free && entry.kind === "use") && <T size="strong" color={entry.amount > 0 ? "#0f7a4c" : colors.text}>{entry.amount > 0 ? `+${price}` : price}</T>}
      </View>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <T size="small" color={colors.text2} style={{ flex: 1 }}>{when(entry.at)}</T>
        {!!used.length && <T size="small" color={colors.primary}>{open ? "Hide" : "Details"}</T>}
      </View>
      {open && used.map((line) => <T key={line} size="small" color={colors.text2}>{line}</T>)}
    </Press>
  );
}

export default function WalletPage() {
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [amount, setAmount] = useState("100");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const paying = useRef<string | null>(null); // The payment that is open in the browser.
  const [waits, setWaits] = useState(false);

  const load = useCallback(() => getWallet().then(setWallet).catch((problem) => setNote(explain(problem).message)), []);
  const check = useCallback(async () => {
    const id = paying.current;
    if (!id) return;
    try {
      const { state, rupees: paid } = await checkPayment(id);
      if (paying.current !== id) return;
      if (state === "paid") {
        paying.current = null;
        setWaits(false);
        setNote(`₹${paid} was added to your wallet.`);
      } else setNote("No payment has arrived yet. If you paid, it can take a minute.");
      await load();
    } catch (problem) {
      setNote(explain(problem).message);
    }
  }, [load]);
  useEffect(() => {
    void load();
    const back = AppState.addEventListener("change", (state) => { if (state === "active") void (paying.current ? check() : load()); });
    return () => back.remove();
  }, [load, check]);

  async function pay() {
    const value = Number(amount);
    if (!wallet) return;
    if (!/^\d+$/.test(amount) || value < wallet.least || value > wallet.most) return setError(`Enter whole rupees from ₹${wallet.least} to ₹${wallet.most}.`);
    setBusy(true);
    setNote("");
    try {
      const { id, page } = await addMoney(value);
      await Linking.openURL(page);
      paying.current = id;
      setWaits(true);
    } catch (problem) {
      setNote(explain(problem).message);
    }
    setBusy(false);
  }

  return (
    <Flow title="Wallet & Usage" onBack={() => (router.canGoBack() ? router.back() : router.replace("/profile"))} foot={null}>
      <Notice text={note} />
      {!wallet ? !note && <Waiting /> : (
        <>
          <View style={[box.card, { gap: 4 }]}>
            {wallet.on ? (
              <>
                <T color={colors.text2}>Your AI credit</T>
                <T accessibilityLabel={`Your AI credit is ${rupees(wallet.balance)}`} style={look.money} maxFontSizeMultiplier={1.3}>{rupees(wallet.balance)}</T>
                {wallet.low && <T size="strong" color={colors.errorText}>Your credit is used up. New AI calls cannot start.</T>}
                <T size="small" color={colors.text2}>It is only for AI work in AskByCall. It cannot be sent to others. Money you added and did not use can be returned within 30 days if you write to us.</T>
              </>
            ) : (
              <><T size="heading">Free now</T><T color={colors.text2}>AskByCall costs nothing in this test version. Here you see what your AI used.</T></>
            )}
          </View>

          {wallet.on && SELLS && !wallet.pays && <View style={[box.card, { gap: 4 }]}><T size="heading">Add money</T><T color={colors.text2}>This opens soon. Until then you can use the credit you have.</T></View>}
          {wallet.on && SELLS && wallet.pays && (
            <View style={[box.card, { gap: 14 }]}>
              <T size="heading">Add money</T>
              <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                {wallet.packs.map((pack) => {
                  const on = amount === String(pack);
                  return <Press key={pack} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { setAmount(String(pack)); setError(""); }} style={[look.pack, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}><T size="strong" color={on ? colors.white : colors.text}>{`₹${pack}`}</T></Press>;
                })}
              </View>
              <Field label="Or another amount" keyboardType="number-pad" maxLength={4} value={amount} error={error} onChangeText={(text) => { setAmount(text.replace(/\D/g, "")); setError(""); }} before={<T color={colors.text2} style={{ paddingLeft: 16 }}>₹</T>} />
              <Button text={busy ? "Please wait" : "Continue to Razorpay"} disabled={busy} onPress={() => void pay()} />
              {waits && <Quiet text="I have paid. Check now" onPress={() => void check()} />}
              <T size="small" color={colors.text2}>{wallet.test ? "Test mode: no real money moves." : "Razorpay opens in your browser. You can pay with UPI, card or net banking."}</T>
            </View>
          )}

          {!!wallet.month.length && (
            <View style={[box.card, { gap: 12 }]}>
              <T size="heading">Last 30 days</T>
              {wallet.month.map(({ feature, spent, times }) => (
                <View key={feature} style={{ flexDirection: "row", gap: 12 }}>
                  <T style={{ flex: 1 }}>{FEATURE[feature] ?? "AI work"}</T>
                  <T color={colors.text2}>{times === 1 ? "1 time" : `${times} times`}</T>
                  {wallet.on && <T size="strong">{rupees(spent)}</T>}
                </View>
              ))}
            </View>
          )}

          <View style={[box.card, { paddingVertical: 8 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 }}><Icon name="note" /><T size="heading" style={{ flex: 1 }}>History</T></View>
            {wallet.entries.length ? wallet.entries.map((entry) => <View key={entry.id}><Rule color={colors.bg2} /><Row entry={entry} free={!wallet.on} /></View>) : <T color={colors.text2} style={{ paddingBottom: 12 }}>Nothing yet. Your AI calls will be listed here.</T>}
          </View>
        </>
      )}
    </Flow>
  );
}

const look = StyleSheet.create({
  money: { fontFamily: "Anek-SemiBold", fontSize: 44, lineHeight: 56 },
  pack: { minWidth: 72, minHeight: 48, paddingHorizontal: 16, borderRadius: 24, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", backgroundColor: colors.input },
});

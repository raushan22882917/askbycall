import { PermissionsAndroid } from "react-native";
import SimCalls, { type Sim } from "../../modules/simcalls";

export type SimChoice = { id: string; name: string; phone: string };

const { READ_PHONE_STATE, READ_PHONE_NUMBERS } = PermissionsAndroid.PERMISSIONS;
const PHONE = [READ_PHONE_STATE, READ_PHONE_NUMBERS];

/** The SIMs in this phone. Null when the person has not allowed it. Android asks only when `ask` is true. */
export async function findSims(ask: boolean): Promise<Sim[] | null> {
  if (!SimCalls) return [];
  if (ask) await PermissionsAndroid.requestMultiple(PHONE);
  return (await PermissionsAndroid.check(READ_PHONE_STATE)) ? SimCalls.sims() : null;
}

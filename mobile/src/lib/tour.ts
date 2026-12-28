import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import type { ScrollViewInstance, ViewInstance } from "react-native";

/** "ask" shows the question, "on" shows the steps. */
export type TourState = "off" | "ask" | "on";

const SEEN = "tour-seen";
let now: TourState = "off";
const watchers = new Set<() => void>();
export function setTour(next: TourState) {
  now = next;
  watchers.forEach((tell) => tell());
}
export const useTour = () => useSyncExternalStore((tell) => { watchers.add(tell); return () => void watchers.delete(tell); }, () => now);

/** The tour is offered once to each person on this phone. Later it is in Help & Support. */
export const wasOffered = (id: string) => { try { return SecureStore.getItem(SEEN) === id; } catch { return true; } };
export const markOffered = (id: string) => void SecureStore.setItemAsync(SEEN, id).catch(() => {});

/** The real buttons that the tour points at. */
export type Spot = "in" | "out" | "wallet" | "add" | "calls" | "profile";
export const spots = new Map<Spot, ViewInstance>();
const keepers = new Map<Spot, (view: ViewInstance | null) => void>();
/** Give this to the "ref" of the button. It is the same function each time, so the button is not registered again and again. */
export function spot(name: Spot) {
  const known = keepers.get(name);
  if (known) return known;
  const keep = (view: ViewInstance | null) => { if (view) spots.set(name, view); else spots.delete(name); };
  keepers.set(name, keep);
  return keep;
}

/** Home's list, so that a button lower on the page can be brought into view. */
export const home: { list: ScrollViewInstance | null; at: number } = { list: null, at: 0 };

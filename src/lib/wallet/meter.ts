import { AsyncLocalStorage } from "node:async_hooks";
import type { Used } from "./prices";

// Collects what Sarvam was used for while one piece of work runs.

export type Meter = { used: Used[]; /** The call it belongs to. */ ref: string | null; /** Nothing useful came out, so the person does not pay. */ failed: boolean; late: ((used: Used) => void) | null };
const running = new AsyncLocalStorage<Meter>();

/** Notes one request that Sarvam answered. Outside of any meter, such as on the demo page, nothing is noted. */
export function used(...one: Used) {
  const meter = running.getStore();
  if (!meter) return;
  if (meter.late) meter.late(one);
  else meter.used.push(one);
}
export const about = (ref: string) => { const meter = running.getStore(); if (meter && !meter.ref) meter.ref = ref; };
export const forFree = () => { const meter = running.getStore(); if (meter) meter.failed = true; };

/** Runs the work, then hands over the numbers once. What comes later, such as slow minutes, is handed over by itself. */
export async function measured<T>(ref: string | null, run: () => Promise<T>, save: (meter: Meter, used: Used[]) => Promise<unknown>): Promise<T> {
  const meter: Meter = { used: [], ref, failed: false, late: null };
  return running.run(meter, async () => {
    try {
      return await run();
    } catch (error) {
      meter.failed = true;
      throw error;
    } finally {
      meter.late = (one) => void save(meter, [one]);
      if (meter.used.length) await save(meter, meter.used);
    }
  });
}

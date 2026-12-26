import { NativeModule, requireOptionalNativeModule } from "expo";

/** Rings the phone like a call when the AI has finished and wants to tell the result. Android only. */
declare class RingModule extends NativeModule {
  /** The address and the key that can only ask "is my AI waiting to talk?". Also looks about every 15 minutes, for calls the AI answered. */
  turnOn(server: string, key: string): void;
  isOn(): boolean;
  /** Stops everything and forgets the key. */
  turnOff(): void;
  /** The AI is busy with a call now, so look every few seconds until it is done. Shows a small notice meanwhile. */
  watch(): void;
  /** The person picked up inside the app, so the ringing stops. */
  answered(id: string): void;
  /** True when the phone may show the ringing screen while it is locked. */
  canFill(): boolean;
  askFill(): void;
}

export default requireOptionalNativeModule<RingModule>("Ring");

import { NativeModule, requireOptionalNativeModule } from "expo";

/** Notes incoming calls on the phone's own SIM. Android only. Nothing is blocked, answered or recorded, and the list stays on the phone. */
declare class SimCallsModule extends NativeModule {
  isPossible(): boolean;
  isOn(): boolean;
  /** Android asks the person. True when they agreed. */
  turnOn(): Promise<boolean>;
  turnOff(): void;
  /** Show a notice during a call that offers to add the AI. */
  setInvite(on: boolean): void;
  /** JSON, newest first: [{ number, at }]. */
  read(): string;
  clear(): void;
  /** Clears the list and switches everything off. */
  forget(): void;
}

export default requireOptionalNativeModule<SimCallsModule>("SimCalls");

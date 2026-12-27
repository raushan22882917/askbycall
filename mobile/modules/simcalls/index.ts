import { NativeModule, requireOptionalNativeModule } from "expo";

export type Sim = { id: string; name: string; slot: number; carrier: string; /** Empty when the SIM does not know it. */ number: string };

/** Notes incoming calls on the phone's own SIM. Android only. Calls are declined only while the person is busy and sends them to their AI. Nothing is answered or recorded, and the list stays on the phone. With the shared AI number, our server is told who is ringing. */
declare class SimCallsModule extends NativeModule {
  isPossible(): boolean;
  isOn(): boolean;
  /** Android asks the person. True when they agreed. */
  turnOn(): Promise<boolean>;
  turnOff(): void;
  /** Show a notice during a call that offers to add the AI. */
  setInvite(on: boolean): void;
  /** While the person is busy, the phone declines each call, so the phone company forwards it to the AI. */
  isStraight(): boolean;
  setStraight(on: boolean): void;
  /** Milliseconds since 1970. 0 means free, -1 means busy until it is changed. */
  setBusyUntil(until: number): void;
  /** For the shared AI number: tells our server who is ringing this phone, so the AI knows whose call it gets. */
  tell(server: string, key: string): void;
  isTelling(): boolean;
  stopTelling(): void;
  /** What the person said after switching forwarding on or off. */
  isForwarded(): boolean;
  setForwarded(on: boolean): void;
  /** Needs the phone permission. */
  sims(): Sim[];
  /** The SIM that people call. Empty until the person chooses. */
  chosenSim(): string;
  setChosenSim(id: string): void;
  /** Sends a forwarding code to the phone company. Any other number is refused. */
  dialCode(code: string, sim: string): boolean;
  /** Android shows the contacts, and the app gets only the one that is tapped. */
  pickContact(): Promise<{ name: string; phone: string } | null>;
  /** JSON, newest first: [{ number, at, sent }]. `sent` is true when the phone declined it for the AI. */
  read(): string;
  clear(): void;
  /** Clears the list and switches everything off. */
  forget(): void;
}

export default requireOptionalNativeModule<SimCallsModule>("SimCalls");

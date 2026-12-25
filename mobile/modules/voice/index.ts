import { NativeModule, requireNativeModule } from "expo";

/** 40 ms of microphone sound, how loud the call is now (0 to 1), and whether that is the AI's voice. */
export type Sound = { audio: string; level: number; ai: boolean };

type Events = {
  onSound: (sound: Sound) => void;
  /** Another app or a real phone call took the sound. */
  onInterrupted: () => void;
};

/**
 * Live sound for one call, 16 kHz 16-bit mono in both directions, with echo removed so the AI does not hear itself.
 * Both voices are also saved together in one sound file.
 */
declare class VoiceModule extends NativeModule<Events> {
  start(recording: string): Promise<void>;
  play(audio: string): void;
  /** Drops what the AI has not said yet. */
  interrupt(): void;
  /** True while there is still AI voice waiting to be played. */
  isPlaying(): boolean;
  /** Loudspeaker, or the earpiece and earphones. Returns what is really used now. */
  setSpeaker(on: boolean): boolean;
  isSpeaker(): boolean;
  stop(): Promise<void>;
}

export default requireNativeModule<VoiceModule>("Voice");

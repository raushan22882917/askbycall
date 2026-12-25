// The browser's sound: 40 ms pieces of 16 kHz speech in, and the assistant's voice out.

export class SoundProblem extends Error {}

// Browsers record at their own speed, often 48 kHz. This averages it down to the 16 kHz that Sarvam hears.
const WORKLET = `registerProcessor("pieces", class extends AudioWorkletProcessor {
  constructor() { super(); this.step = sampleRate / 16000; this.at = 0; this.sum = 0; this.count = 0; this.piece = new Int16Array(640); this.filled = 0; }
  process([input]) {
    for (const value of input[0] ?? []) {
      this.sum += value; this.count++;
      if (++this.at < this.step) continue;
      this.at -= this.step;
      this.piece[this.filled++] = Math.max(-1, Math.min(1, this.sum / this.count)) * 32767;
      this.sum = this.count = 0;
      if (this.filled === 640) { this.port.postMessage(this.piece.slice()); this.filled = 0; }
    }
    return true;
  }
});`;

export type Sound = { play: (audio: string, done: () => void) => void; hush: () => void; close: () => void };

function explain(error: unknown) {
  const name = (error as Error)?.name;
  if (name === "NotAllowedError") return "The microphone is blocked. Allow it for this site in your browser, or type instead.";
  if (name === "NotFoundError") return "No microphone was found. Connect one, or type instead.";
  if (name === "NotReadableError") return "Another app is using the microphone. Close it, or type instead.";
  return "The sound could not start in this browser. Try Chrome, Edge or Safari.";
}

/** Must be called from a tap, or the browser stays silent. Without `onPiece` the microphone is never asked for. */
export async function openSound(onPiece?: (sound: string) => void): Promise<Sound> {
  const speaker = new AudioContext();
  let microphone: MediaStream | undefined;
  let playing: AudioBufferSourceNode | null = null;
  const close = () => {
    microphone?.getTracks().forEach((track) => track.stop());
    speaker.close().catch(() => {});
  };
  try {
    await speaker.resume();
    if (onPiece) {
      if (!navigator.mediaDevices) throw new DOMException("", "NotFoundError");
      microphone = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      const code = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
      await speaker.audioWorklet.addModule(code).finally(() => URL.revokeObjectURL(code));
      const pieces = new AudioWorkletNode(speaker, "pieces");
      pieces.port.onmessage = ({ data }: MessageEvent<Int16Array>) => onPiece(String.fromCharCode(...new Uint8Array(data.buffer)));
      speaker.createMediaStreamSource(microphone).connect(pieces).connect(speaker.destination); // It gives no sound out, but must be connected to run.
    }
  } catch (error) {
    close();
    throw new SoundProblem(explain(error));
  }
  const hush = () => {
    if (!playing) return;
    playing.onended = null;
    playing.stop();
    playing = null;
  };
  return {
    hush,
    close: () => { hush(); close(); },
    play(audio, done) {
      hush();
      const bytes = Uint8Array.from(atob(audio), (letter) => letter.charCodeAt(0));
      const sound = new Int16Array(bytes.buffer, 0, bytes.length >> 1);
      const buffer = speaker.createBuffer(1, Math.max(1, sound.length), 16_000);
      const channel = buffer.getChannelData(0);
      sound.forEach((value, i) => (channel[i] = value / 32768));
      playing = speaker.createBufferSource();
      playing.buffer = buffer;
      playing.connect(speaker.destination);
      playing.onended = () => { playing = null; done(); };
      playing.start();
    },
  };
}

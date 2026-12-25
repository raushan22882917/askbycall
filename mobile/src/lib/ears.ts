// Finds where a person starts and stops talking, in pieces of 40 ms of 16 kHz sound.

const PIECE = 0.04;
const BEFORE = 8; // Pieces kept from before the first loud one, so the first letter is not cut.
const PAUSE = 21; // 0.85 seconds of quiet means the person has finished.
const LONGEST = 28 / PIECE; // Sarvam takes 30 seconds at once.

export function loudness(sound: string) {
  let sum = 0;
  for (let i = 0; i + 1 < sound.length; i += 2) {
    const value = ((sound.charCodeAt(i) | (sound.charCodeAt(i + 1) << 8)) << 16) >> 16;
    sum += value * value;
  }
  return sound.length > 1 ? Math.sqrt(sum / (sound.length >> 1)) / 32768 : 0;
}

export type Event = { type: "quiet" } | { type: "started" } | { type: "talking" } | { type: "said"; sound: string };

export function makeEars() {
  let kept: string[] = [];
  let loud = 0; // loud pieces in a row
  let voiced = 0;
  let still = 0;
  let talking = false;
  let room = 0.004; // how loud the room is when nobody talks

  const reset = () => {
    kept = [];
    loud = voiced = still = 0;
    talking = false;
  };

  /** `overAi` is true while the AI talks. Then the person must be louder and longer, so a leftover echo does not count. */
  const hear = (sound: string, overAi = false): Event => {
    const level = loudness(sound);
    const isLoud = level > Math.max(overAi ? 0.05 : 0.012, room * 3);
    kept.push(sound);
    loud = isLoud ? loud + 1 : 0;
    if (!talking) {
      if (!overAi) room = Math.min(0.03, level < room ? level * 0.3 + room * 0.7 : level * 0.02 + room * 0.98);
      if (loud >= (overAi ? 7 : 3)) {
        talking = true;
        voiced = loud;
        still = 0;
        return { type: "started" };
      }
      kept = kept.slice(-BEFORE - loud);
      return { type: "quiet" };
    }
    if (isLoud) voiced++;
    still = isLoud ? 0 : still + 1;
    if (still < PAUSE && kept.length < LONGEST) return { type: "talking" };
    const said = kept.join("");
    const enough = voiced >= 5; // Under 0.2 seconds is a cough or a click.
    reset();
    return enough ? { type: "said", sound: said } : { type: "quiet" };
  };

  return { hear, reset };
}

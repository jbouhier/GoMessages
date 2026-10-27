// Voice messages: the waveform drawn in the bubble, from the file itself
// (the phone sends no waveform), and the speeds the player cycles through.

/** Bars in a voice message's waveform. */
export const BARS = 40;

/** Playback speeds, in the order the speed button walks them. */
export const SPEEDS = [1, 1.5, 2] as const;

export function nextSpeed(rate: number): number {
  const i = SPEEDS.indexOf(rate as (typeof SPEEDS)[number]);
  return SPEEDS[(i + 1) % SPEEDS.length];
}

/** The loudness of each of `bars` equal slices of the samples, 0 to 1,
 *  scaled so the loudest slice is 1. Silence keeps a sliver of a bar so the
 *  waveform never has holes. */
export function peaks(samples: Float32Array, bars = BARS): number[] {
  const out = new Array<number>(bars).fill(0);
  if (!samples.length) return out.map(() => FLOOR);
  const per = samples.length / bars;
  for (let b = 0; b < bars; b++) {
    const start = Math.floor(b * per);
    const end = Math.max(start + 1, Math.floor((b + 1) * per));
    let sum = 0;
    for (let i = start; i < end && i < samples.length; i++) sum += samples[i] * samples[i];
    out[b] = Math.sqrt(sum / (end - start)); // RMS: closer to loudness than the peak
  }
  const max = Math.max(...out);
  return out.map((v) => (max > 0 ? Math.max(FLOOR, v / max) : FLOOR));
}

const FLOOR = 0.08;

/** A flat waveform, for before the file is in or when it can't be decoded. */
export const FLAT: number[] = new Array(BARS).fill(FLOOR);

export interface Waveform {
  bars: number[];
  /** Seconds, from the decoded audio: m4a files often report none before
   *  they play. */
  duration: number;
}

let ctx: AudioContext | null = null;
const cache = new Map<string, Promise<Waveform | null>>();

/** The waveform of the audio file at url, decoded once per file; null when
 *  the web view can't decode it (AMR from old MMS, say). */
export function waveform(url: string): Promise<Waveform | null> {
  let p = cache.get(url);
  if (!p) {
    p = decode(url);
    cache.set(url, p);
  }
  return p;
}

async function decode(url: string): Promise<Waveform | null> {
  try {
    const data = await (await fetch(url)).arrayBuffer();
    // Decoding needs no sound out: a suspended context is fine, and creating
    // one outside a click is allowed.
    ctx ??= new AudioContext();
    const buf = await ctx.decodeAudioData(data);
    return { bars: peaks(buf.getChannelData(0)), duration: buf.duration };
  } catch {
    return null;
  }
}

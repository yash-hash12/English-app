// Synthesised sound effects (WebAudio) — no audio files to ship, works offline.
import { getProgress } from "./store";

let ctx: AudioContext | null = null;
function ac(): AudioContext | null {
  if (!getProgress().settings.sound) return null;
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, dur: number, type: OscillatorType = "sine", vol = 0.2, delay = 0, slideTo?: number) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(dur: number, vol = 0.25, from = 3000, to = 600) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime;
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
}

const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];

export const sfx = {
  /** Unlock audio on the first user gesture (mobile browsers require it). */
  unlock: () => void ac(),
  swish: () => noise(0.12, 0.08, 4000, 1500),
  slice: (combo = 1) => {
    noise(0.18, 0.3, 5000, 800);
    tone(PENTA[Math.min(combo - 1, PENTA.length - 1)], 0.35, "triangle", 0.18, 0.02);
  },
  wrong: () => {
    tone(160, 0.3, "square", 0.12, 0, 80);
    noise(0.2, 0.15, 400, 100);
  },
  tap: () => tone(700, 0.06, "triangle", 0.08),
  correct: () => {
    tone(880, 0.18, "triangle", 0.15);
    tone(1318.5, 0.3, "triangle", 0.12, 0.08);
  },
  forge: () => {
    tone(523.25, 0.15, "triangle", 0.15);
    tone(659.25, 0.15, "triangle", 0.15, 0.08);
    tone(783.99, 0.35, "triangle", 0.15, 0.16);
  },
  hit: (crit = false) => {
    noise(0.25, 0.35, crit ? 6000 : 3000, 200);
    tone(crit ? 220 : 180, 0.25, "sawtooth", 0.1, 0, 60);
  },
  hurt: () => {
    tone(110, 0.4, "sawtooth", 0.15, 0, 55);
    noise(0.3, 0.2, 800, 100);
  },
  win: () => [0, 2, 4, 5, 7].forEach((n, i) => tone(PENTA[n], 0.4, "triangle", 0.15, i * 0.11)),
  lose: () => [4, 2, 1, 0].forEach((n, i) => tone(PENTA[n] / 2, 0.45, "sine", 0.18, i * 0.18)),
  star: (i: number) => tone(PENTA[3 + i * 2], 0.3, "sine", 0.15),
};

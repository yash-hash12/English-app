// Synthesised sound effects (WebAudio) — no audio files to ship, works offline.
import { getProgress } from "./store";

type WithAudioSession = Navigator & { audioSession?: { type: string } };

/**
 * An iPhone in silent mode mutes a page's sound effects (though not its speech), so Andy never
 * heard them. A "playback" audio session (Safari 16.4+) lets them through, like the spoken words.
 * With the effects off in Settings, the page goes back to the default and follows silent mode.
 */
function audioSession(effectsOn: boolean) {
  const s = (navigator as WithAudioSession).audioSession;
  const type = effectsOn ? "playback" : "auto";
  try {
    if (s && s.type !== type) s.type = type;
  } catch {
    // Not settable in this browser: nothing to do.
  }
}

let ctx: AudioContext | null = null;
function ac(): AudioContext | null {
  if (!getProgress().settings.sound) {
    if (ctx?.state === "running") ctx.suspend().catch(() => {});
    audioSession(false);
    return null;
  }
  try {
    audioSession(true);
    // iPhones "interrupt" the sound for a call or another app's music, and don't always let go:
    // start a new one then (a tap, where most sounds come from, allows that).
    const state: string | undefined = ctx?.state;
    if (state === "interrupted") ctx!.close().catch(() => {});
    if (!ctx || state === "closed" || state === "interrupted") ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    // "suspended" until a tap allows it.
    if (ctx.state !== "running") ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

// When the effects playing now have died away (performance.now() ms). Speech waits for this:
// on an iPhone a spoken word ducks or cuts off any sound under it, so the two take turns.
let quietAt = 0;
const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
const ringFor = (sec: number) => {
  quietAt = Math.max(quietAt, now() + sec * 1000);
};
/** Milliseconds until the sound effects playing now have finished (0 when quiet). */
export const quietIn = () => Math.max(0, quietAt - now());

/** A word is being said (or about to be): small sounds keep out of its way. */
const speaking = () => typeof speechSynthesis !== "undefined" && (speechSynthesis.speaking || speechSynthesis.pending);

// Back from another app or the lock screen, an iPhone can leave the sound "interrupted" for good,
// whatever resume() says. Start afresh with the next sound instead (normally a tap, which allows it).
if (typeof document !== "undefined")
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || !ctx || ctx.state === "running") return;
    const old = ctx;
    ctx = null;
    old.close().catch(() => {});
  });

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
  ringFor(delay + dur * 0.6);
}

/** A held note with a flat top, softened by a low-pass: one pulse of a buzzer. */
function hold(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, cutoff = 2400) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const f = a.createBiquadFilter();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  f.type = "lowpass";
  f.frequency.value = cutoff;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.setValueAtTime(vol, t + dur - 0.045);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f).connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
  ringFor(delay + dur);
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
  ringFor(dur * 0.7);
}

const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];

export const sfx = {
  /** Unlock audio on a tap (phones require one). Not while a word is being said: waking the
   *  sound then could cut the word off. */
  unlock: () => void (speaking() || ac()),
  swish: () => noise(0.12, 0.08, 4000, 1500),
  slice: (combo = 1) => {
    noise(0.18, 0.3, 5000, 800);
    tone(PENTA[Math.min(combo - 1, PENTA.length - 1)], 0.35, "triangle", 0.18, 0.02);
  },
  /** "Bu-bu": a soft buzzer in two short pulses, pitched so a phone speaker plays its buzz. */
  wrong: () => {
    hold(220, 0.1, "square", 0.3);
    hold(220, 0.18, "square", 0.3, 0.14);
  },
  tap: () => void (speaking() || tone(700, 0.06, "triangle", 0.08)),
  /** "Ding-ding!": two bright notes going up, loud enough to hear through a phone speaker. */
  correct: () => {
    tone(880, 0.22, "triangle", 0.5);
    tone(1318.5, 0.32, "triangle", 0.45, 0.07);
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

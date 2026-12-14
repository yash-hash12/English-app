// English pronunciation with the phone's built-in voices (Web Speech API), and optional
// speech recognition for the "Say it" practice where the browser supports it.
import { quietIn } from "./audio";
import { getProgress } from "./store";

let cache: { lang: string; voice: SpeechSynthesisVoice | null } | null = null;

function voiceFor(lang: string): SpeechSynthesisVoice | null {
  if (cache?.lang === lang) return cache.voice;
  const voices = typeof speechSynthesis !== "undefined" ? speechSynthesis.getVoices() : [];
  const exact = voices.filter((v) => v.lang.replace("_", "-") === lang);
  // Prefer well-known natural voices when present.
  const preferred = ["Samantha", "Ava", "Allison", "Google US English", "Daniel", "Serena", "Google UK English Female", "Karen"];
  const voice = preferred.map((n) => exact.find((v) => v.name.includes(n))).find(Boolean) ?? exact.find((v) => v.localService) ?? exact[0] ?? voices.find((v) => v.lang.startsWith("en")) ?? null;
  cache = { lang, voice };
  return voice;
}

if (typeof speechSynthesis !== "undefined") {
  speechSynthesis.onvoiceschanged = () => {
    cache = null;
  };
}

export const canSpeak = () => typeof speechSynthesis !== "undefined";

/** Say an English word or sentence. `force` speaks even when auto-voice is off (🔊 buttons). */
export function speak(text: string, force = false, rate?: number) {
  speakAll([text], force, rate);
}

let primed = false;
/** iPhones only allow speech after it was first started by a tap: call this from a tap handler. */
export function primeSpeech() {
  if (primed || !canSpeak()) return;
  primed = true;
  try {
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0;
    speechSynthesis.speak(u);
  } catch {
    /* no speech support */
  }
}

let waiting = 0;

/** Say several things one after another ("light … right"). */
export function speakAll(texts: string[], force = false, rate?: number) {
  const { voice, voiceRate, accent } = getProgress().settings;
  const list = texts.map((x) => x.replace(/[{}[\]]/g, "").trim()).filter(Boolean);
  if ((!voice && !force) || !list.length || !canSpeak()) return;
  const say = () => {
    try {
      const lang = accent === "uk" ? "en-GB" : "en-US";
      const v = voiceFor(lang);
      for (const text of list) {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = lang;
        u.rate = rate ?? voiceRate;
        if (v) u.voice = v;
        speechSynthesis.speak(u);
      }
    } catch {
      /* no speech support */
    }
  };
  try {
    speechSynthesis.cancel();
  } catch {
    /* no speech support */
  }
  // The newest request wins, as with cancel() above.
  clearTimeout(waiting);
  // After an answer sound, the word comes once the sound has finished: on an iPhone speech
  // ducks or cuts off any sound under it. (A tap's click is too short to wait for.)
  const wait = quietIn();
  if (wait >= 100) waiting = setTimeout(say, wait) as unknown as number;
  else say();
}

// --- Speech recognition ("Say it") ----------------------------------------------------

interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start: () => void;
  abort: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

function Recognition(): (new () => RecognitionLike) | null {
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as (new () => RecognitionLike) | null;
}

export const canListen = () => typeof window !== "undefined" && !!Recognition();

/** Listen once; resolves with what was heard (several guesses), or rejects with an error code. */
export function listenOnce(timeoutMs = 6000): { promise: Promise<string[]>; stop: () => void } {
  const R = Recognition();
  let rec: RecognitionLike | null = null;
  let timer = 0;
  const promise = new Promise<string[]>((resolve, reject) => {
    if (!R) return reject(new Error("unsupported"));
    rec = new R();
    rec.lang = getProgress().settings.accent === "uk" ? "en-GB" : "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 5;
    rec.continuous = false;
    let done = false;
    rec.onresult = (e) => {
      done = true;
      const alts: string[] = [];
      const first = e.results[0];
      for (let i = 0; i < first.length; i++) alts.push(first[i].transcript.trim().toLowerCase());
      resolve(alts);
    };
    rec.onerror = (e) => {
      done = true;
      reject(new Error(e.error || "error"));
    };
    rec.onend = () => {
      window.clearTimeout(timer);
      if (!done) resolve([]);
    };
    timer = window.setTimeout(() => rec?.abort(), timeoutMs);
    try {
      rec.start();
    } catch (err) {
      reject(err as Error);
    }
  });
  return { promise, stop: () => rec?.abort() };
}

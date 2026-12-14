// The sound effects on an iPhone: they must get past silent mode, and keep working after the
// phone "interrupts" them. Run against a fake AudioContext and a fake Safari audio session.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
const node = <T extends object>(o: T) => ({ ...o, connect: <N>(next: N) => next });

class FakeContext {
  static made: FakeContext[] = [];
  static notes = 0;
  state = "suspended";
  currentTime = 0;
  sampleRate = 48000;
  destination = {};
  closed = false;
  constructor() {
    FakeContext.made.push(this);
  }
  resume() {
    if (this.state !== "closed") this.state = "running";
    return Promise.resolve();
  }
  suspend() {
    this.state = "suspended";
    return Promise.resolve();
  }
  close() {
    this.closed = true;
    this.state = "closed";
    return Promise.resolve();
  }
  createOscillator = () => (FakeContext.notes++, node({ type: "", frequency: param(), start() {}, stop() {} }));
  createGain = () => node({ gain: param() });
  createBiquadFilter = () => node({ type: "", frequency: param(), Q: param() });
  createBuffer = (_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) });
  createBufferSource = () => node({ buffer: null as unknown, start() {} });
}

let onVisible: (() => void) | null = null;
const doc = {
  visibilityState: "visible",
  addEventListener: (type: string, fn: () => void) => {
    if (type === "visibilitychange") onVisible = fn;
  },
};

// The phone's voice: records what it was asked to say.
const said: string[] = [];
const synth = {
  speaking: false,
  pending: false,
  onvoiceschanged: null as unknown,
  getVoices: () => [],
  speak: (u: { text: string }) => void said.push(u.text),
  cancel: () => {},
};

async function load(session: { type: string } | undefined = { type: "auto" }) {
  vi.resetModules();
  FakeContext.made = [];
  FakeContext.notes = 0;
  onVisible = null;
  said.length = 0;
  synth.speaking = false;
  vi.stubGlobal("navigator", session ? { audioSession: session } : {});
  vi.stubGlobal("window", { AudioContext: FakeContext });
  vi.stubGlobal("document", doc);
  vi.stubGlobal("speechSynthesis", synth);
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      lang = "";
      rate = 1;
      voice = null;
      constructor(public text: string) {}
    },
  );
  const { sfx, quietIn } = await import("../lib/audio");
  const { speak } = await import("../lib/speech");
  const { updateSettings } = await import("../lib/store");
  return { sfx, quietIn, speak, updateSettings, session };
}

beforeEach(() => {
  doc.visibilityState = "visible";
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("sound effects on an iPhone", () => {
  it("ask for a playback session, so silent mode doesn't mute them", async () => {
    const { sfx, session } = await load();
    sfx.correct();
    expect(session!.type).toBe("playback");
    expect(FakeContext.made).toHaveLength(1);
    expect(FakeContext.made[0].state).toBe("running");
  });

  it("go back to following silent mode when they're turned off in Settings", async () => {
    const { sfx, updateSettings, session } = await load();
    sfx.tap();
    updateSettings({ sound: false });
    sfx.wrong();
    expect(session!.type).toBe("auto");
    expect(FakeContext.made[0].state).toBe("suspended");
    expect(FakeContext.made).toHaveLength(1);
    updateSettings({ sound: true });
    sfx.correct();
    expect(session!.type).toBe("playback");
    expect(FakeContext.made[0].state).toBe("running");
  });

  it("start a new context when the phone left the old one interrupted", async () => {
    const { sfx } = await load();
    sfx.correct();
    FakeContext.made[0].state = "interrupted"; // another app's music, a call…
    sfx.wrong();
    expect(FakeContext.made).toHaveLength(2);
    expect(FakeContext.made[0].closed).toBe(true);
    expect(FakeContext.made[1].state).toBe("running");
  });

  it("start afresh back in the app if the sound didn't come back", async () => {
    const { sfx } = await load();
    sfx.correct();
    const first = FakeContext.made[0];
    first.state = "suspended"; // stuck after the lock screen
    onVisible!();
    expect(first.closed).toBe(true);
    sfx.correct();
    expect(FakeContext.made).toHaveLength(2);
    expect(FakeContext.made[1].state).toBe("running");
  });

  it("keep a context that came back by itself", async () => {
    const { sfx } = await load();
    sfx.correct();
    onVisible!();
    sfx.correct();
    expect(FakeContext.made).toHaveLength(1);
    expect(FakeContext.made[0].closed).toBe(false);
  });

  it("still play where there's no audio session API (older iPhones, other phones)", async () => {
    const { sfx } = await load(undefined);
    expect(() => sfx.correct()).not.toThrow();
    expect(FakeContext.made).toHaveLength(1);
  });
});

describe("sound effects and spoken words take turns", () => {
  it("a word after an answer sound waits until the sound has finished", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { sfx, quietIn, speak } = await load();
    sfx.correct();
    const ring = quietIn();
    expect(ring).toBeGreaterThan(150);
    expect(ring).toBeLessThan(400); // short: the word follows quickly
    speak("apple", true);
    expect(said).toEqual([]);
    vi.advanceTimersByTime(ring + 5);
    expect(said).toEqual(["apple"]);
  });

  it("the buzzer is short too", async () => {
    const { sfx, quietIn } = await load();
    sfx.wrong();
    expect(quietIn()).toBeLessThan(400);
  });

  it("with nothing playing, or only a tap's click, the word is said at once", async () => {
    const { sfx, speak } = await load();
    speak("apple", true);
    expect(said).toEqual(["apple"]);
    sfx.tap();
    speak("banana", true);
    expect(said).toEqual(["apple", "banana"]);
  });

  it("the newest word wins while waiting", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { sfx, speak } = await load();
    sfx.correct();
    speak("apple", true);
    speak("banana", true);
    vi.advanceTimersByTime(1000);
    expect(said).toEqual(["banana"]);
  });

  it("no click, and no waking the sound, while a word is being said", async () => {
    const { sfx } = await load();
    synth.speaking = true;
    sfx.unlock();
    sfx.tap();
    expect(FakeContext.made).toHaveLength(0);
    expect(FakeContext.notes).toBe(0);
    synth.speaking = false;
    sfx.tap();
    expect(FakeContext.notes).toBe(1);
  });

  it("answer sounds still play during a word (they matter more than a click)", async () => {
    const { sfx } = await load();
    synth.speaking = true;
    sfx.correct();
    expect(FakeContext.notes).toBe(2);
  });
});

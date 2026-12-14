// The sound effects on an iPhone: they must get past silent mode, and keep working after the
// phone "interrupts" them. Run against a fake AudioContext and a fake Safari audio session.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
const node = <T extends object>(o: T) => ({ ...o, connect: <N>(next: N) => next });

class FakeContext {
  static made: FakeContext[] = [];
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
  createOscillator = () => node({ type: "", frequency: param(), start() {}, stop() {} });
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

async function load(session: { type: string } | undefined = { type: "auto" }) {
  vi.resetModules();
  FakeContext.made = [];
  onVisible = null;
  vi.stubGlobal("navigator", session ? { audioSession: session } : {});
  vi.stubGlobal("window", { AudioContext: FakeContext });
  vi.stubGlobal("document", doc);
  const { sfx } = await import("../lib/audio");
  const { updateSettings } = await import("../lib/store");
  return { sfx, updateSettings, session };
}

beforeEach(() => {
  doc.visibilityState = "visible";
});
afterEach(() => {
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

// Small vibrations for feedback. Android browsers support this; iPhone web apps can't
// vibrate, so there it does nothing.
import { getProgress } from "./store";

const can = typeof navigator !== "undefined" && "vibrate" in navigator;
const buzz = (p: number | number[]) => {
  if (!can || !getProgress().settings.haptics) return;
  try {
    navigator.vibrate(p);
  } catch {
    /* not allowed */
  }
};

export const haptic = {
  tap: () => buzz(8),
  good: () => buzz([12, 40, 18]),
  bad: () => buzz([40, 30, 40]),
  heavy: () => buzz(30),
};

// Installing to the home screen, keeping data safe, updates and offline word data.
import { useSyncExternalStore } from "react";
import { LETTERS, loadShard } from "./dict";

export const isStandalone = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);

export const isIOS = () =>
  typeof navigator !== "undefined" && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && navigator.maxTouchPoints > 1));

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}

interface PwaState {
  installPrompt: InstallPrompt | null;
  needRefresh: boolean;
  update: (() => void) | null;
}

let state: PwaState = { installPrompt: null, needRefresh: false, update: null };
const listeners = new Set<() => void>();
const set = (patch: Partial<PwaState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

export function usePwa(): PwaState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
  );
}

export async function promptInstall() {
  const p = state.installPrompt;
  if (!p) return;
  await p.prompt();
  await p.userChoice.catch(() => undefined);
  set({ installPrompt: null });
}

export function initPwa() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    set({ installPrompt: e as InstallPrompt });
  });
  // Ask the browser not to clear our storage when space runs low.
  void navigator.storage?.persist?.().catch(() => undefined);
  if (import.meta.env.PROD && "serviceWorker" in navigator) {
    void import("virtual:pwa-register").then(({ registerSW }) => {
      const update = registerSW({
        immediate: true,
        onNeedRefresh: () => set({ needRefresh: true, update: () => void update(true) }),
        onRegisteredSW: (_url, reg) => {
          scheduleDictPrefetch();
          if (reg) watchForUpdates(reg);
        },
      });
    });
  }
}

const PREFETCH_KEY = "oboe-andy:dict-offline";
const VERSION = import.meta.env.VITE_BUILD_ID ?? "dev";

/** Nothing is open that a reload would lose: no game, form or panel. */
const idle = () => !history.state?.overlay && !document.querySelector('[role="dialog"]');

/**
 * A home-screen app can stay open in the background for days without reloading, so it would
 * never see a new version. Look for one whenever it comes back to the front, and install a
 * waiting one when it's put away with nothing open, so the next visit has it.
 */
function watchForUpdates(reg: ServiceWorkerRegistration) {
  let checked = Date.now();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      if (Date.now() - checked < 10 * 60_000) return;
      checked = Date.now();
      void reg.update().catch(() => undefined);
    } else if (state.needRefresh && state.update && idle()) {
      state.update();
    }
  });
}

/** Once the service worker is in control, quietly download every dictionary part for offline use. */
function scheduleDictPrefetch() {
  if (localStorage.getItem(PREFETCH_KEY) === VERSION) return;
  const run = async () => {
    if (!navigator.onLine || !navigator.serviceWorker?.controller) return;
    try {
      for (const l of LETTERS) await loadShard(l);
      localStorage.setItem(PREFETCH_KEY, VERSION); // only once every part arrived
    } catch {
      // Lost the connection: try again on the next launch.
    }
  };
  const later = () => window.setTimeout(() => void run(), 4000);
  if (navigator.serviceWorker?.controller) later();
  else navigator.serviceWorker?.addEventListener("controllerchange", later, { once: true });
}

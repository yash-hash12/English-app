import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { sfx } from "../lib/audio";
import { haptic } from "../lib/haptics";
import { canSpeak, speak } from "../lib/speech";
import { useT } from "../lib/i18n";
import { LINE } from "../lib/srs";
import { parseMarked } from "../lib/text";

// --- Icons -------------------------------------------------------------------

const svg = (d: ReactNode, cls = "h-6 w-6") => (
  <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
);

export const Icon = {
  sun: svg(
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>,
  ),
  cards: svg(
    <>
      <rect x="3" y="6" width="14" height="15" rx="2.5" />
      <path d="M7 3h11.5A2.5 2.5 0 0121 5.5V17" />
    </>,
  ),
  list: svg(<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />),
  chart: svg(<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />),
  gear: svg(
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />
    </>,
  ),
  plus: svg(<path d="M12 5v14M5 12h14" />),
  close: svg(<path d="M6 6l12 12M18 6L6 18" />),
  back: svg(<path d="M15 18l-6-6 6-6" />),
  chevron: svg(<path d="M9 6l6 6-6 6" />, "h-5 w-5"),
  play: svg(<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none" />, "h-5 w-5"),
  speaker: svg(
    <>
      <path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" stroke="none" />
      <path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" />
    </>,
    "h-5 w-5",
  ),
  turtle: svg(
    <>
      <path d="M4 15c0-4 3.6-7 8-7s8 3 8 7z" />
      <path d="M20 13.5h1.5a1.5 1.5 0 000-3H20M6 15l-1 3M18 15l1 3M9 8.5l1.5 6.5M15 8.5l-1.5 6.5" />
    </>,
    "h-5 w-5",
  ),
  mic: svg(
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0014 0M12 18v3" />
    </>,
  ),
  trash: svg(<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />, "h-5 w-5"),
  pencil: svg(<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />, "h-5 w-5"),
  check: svg(<path d="M5 12.5l4.5 4.5L19 7.5" />, "h-5 w-5"),
  search: svg(
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </>,
    "h-5 w-5",
  ),
  calendar: svg(
    <>
      <rect x="3" y="5" width="18" height="16" rx="2.5" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>,
    "h-5 w-5",
  ),
  copy: svg(
    <>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" />
    </>,
    "h-5 w-5",
  ),
  share: svg(<path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6" />, "h-5 w-5"),
  download: svg(<path d="M12 3v12M7 10l5 5 5-5M5 19h14" />, "h-5 w-5"),
  upload: svg(<path d="M12 21V9M7 14l5-5 5 5M5 4h14" />, "h-5 w-5"),
  sparkle: svg(<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" fill="currentColor" stroke="none" />, "h-5 w-5"),
  pen: svg(<path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" />, "h-5 w-5"),
  folder: svg(<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />, "h-5 w-5"),
  text: svg(<path d="M4 6h16M4 12h10M4 18h13" />, "h-5 w-5"),
};

// --- Buttons -----------------------------------------------------------------

type Variant = "primary" | "glass" | "ghost" | "cream" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "grad-fire text-ink shadow-[0_10px_24px_-8px_rgba(170,230,90,0.55),inset_0_1px_0_rgba(255,255,255,0.5)]",
  glass: "glass text-white",
  ghost: "bg-white/6 text-white",
  cream: "bg-cream text-ink shadow-[0_5px_0_var(--color-cream-2)]",
  danger: "bg-rose/15 text-rose",
};

export function Button({ variant = "primary", className = "", children, onClick, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...rest}
      onClick={(e) => {
        sfx.unlock();
        sfx.tap();
        haptic.tap();
        onClick?.(e);
      }}
      className={`press rounded-2xl px-5 py-3.5 font-extrabold tracking-wide disabled:opacity-40 ${VARIANTS[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function IconButton({ label, onClick, children, className = "" }: { label: string; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={() => {
        sfx.unlock();
        sfx.tap();
        haptic.tap();
        onClick();
      }}
      className={`press flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-mute active:bg-white/10 ${className}`}
    >
      {children}
    </button>
  );
}

export function SpeakButton({ text, className = "", slow = false, label }: { text: string; className?: string; slow?: boolean; label?: string }) {
  if (!canSpeak()) return null;
  return (
    <button
      aria-label={label ?? `Play ${text}`}
      onClick={(e) => {
        e.stopPropagation();
        speak(text, true, slow ? 0.6 : undefined);
      }}
      className={`press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/8 text-white ${className}`}
    >
      {slow ? Icon.turtle : Icon.speaker}
    </button>
  );
}

/** A pill that can be on or off (filters, sources, meanings). */
export function Chip({ on, onClick, children, className = "" }: { on: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      onClick={() => {
        haptic.tap();
        onClick();
      }}
      aria-pressed={on}
      className={`press shrink-0 rounded-full px-3.5 py-2 text-sm font-bold transition ${on ? "bg-fire text-ink shadow-[0_0_14px_rgba(215,247,91,0.35)]" : "bg-white/7 text-white/85"} ${className}`}
    >
      {children}
    </button>
  );
}

/** Two to four options side by side. */
export function Segmented<T extends string | number>({ value, options, onChange }: { value: T; options: { v: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-2xl bg-white/6 p-1">
      {options.map((o) => (
        <button
          key={String(o.v)}
          onClick={() => {
            haptic.tap();
            onChange(o.v);
          }}
          aria-pressed={value === o.v}
          className={`flex-1 rounded-xl px-2 py-2 text-sm font-extrabold transition ${value === o.v ? "bg-fire text-ink" : "text-mute"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// --- Containers ----------------------------------------------------------------

/**
 * The part of the screen the keyboard leaves visible. On iPhone the keyboard covers fixed
 * elements instead of resizing the page, so sheets fit themselves into this area.
 */
function useVisibleArea() {
  const read = () => {
    const vv = window.visualViewport;
    return vv ? { top: Math.max(0, vv.offsetTop), height: vv.height } : null;
  };
  const [area, setArea] = useState(read);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => setArea(read());
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);
  return area;
}

/** Enter in a one-line field runs `fn`, but not the Enter that confirms Japanese input. */
export const onEnter = (fn: () => void) => (e: ReactKeyboardEvent) => {
  if (e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229) return;
  e.preventDefault();
  fn();
};

/** Open sheets, newest last: Escape closes only the one on top. */
const openSheets: object[] = [];

/**
 * A panel that slides up from the bottom. It always has a way out: the ✕ button, a swipe
 * down (from the top bar, or anywhere while scrolled to the top), or a tap above it.
 */
export function Sheet({ onClose, children, tall = false, label }: { onClose: () => void; children: ReactNode; tall?: boolean; label?: string }) {
  const t = useT();
  const area = useVisibleArea();
  const keyboard = !!area && window.innerHeight - area.height > 120;
  const panel = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  // Closing happens once, however many ways it's asked for at the same moment.
  const closed = useRef(false);
  const close = useRef(() => {
    if (closed.current) return;
    closed.current = true;
    onCloseRef.current();
  });

  useEffect(() => {
    const me = {};
    openSheets.push(me);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing || e.keyCode === 229) return;
      if (openSheets[openSheets.length - 1] === me) close.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      openSheets.splice(openSheets.indexOf(me), 1);
    };
  }, []);

  // Swipe down to close. Native listeners, so the move can stop the page from scrolling.
  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    let startX = 0;
    let startY = 0;
    let startT = 0;
    let dy = 0;
    let state: "idle" | "maybe" | "drag" | "scroll" = "idle";
    let noClickUntil = 0;
    const set = (y: number, animate: boolean) => {
      el.style.animation = "none"; // the slide-in animation would otherwise pin the position
      el.style.transition = animate ? "transform 0.22s cubic-bezier(0.2, 0.85, 0.25, 1)" : "none";
      el.style.transform = y ? `translateY(${y}px)` : "";
    };
    let timer = 0;
    const start = (e: TouchEvent) => {
      if (state === "drag") {
        set(0, true);
        noClickUntil = performance.now() + 400;
      }
      state = "idle";
      if (e.touches.length !== 1) return;
      const target = e.target as HTMLElement;
      const fromBar = !body.current?.contains(target);
      const atTop = (body.current?.scrollTop ?? 0) <= 0;
      // Fields keep their own gestures.
      if (!target.closest("input, textarea, select, [data-nodrag]") && (fromBar || atTop)) state = "maybe";
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      startT = performance.now();
      dy = 0;
    };
    const move = (e: TouchEvent) => {
      if (state === "idle" || state === "scroll") return;
      dy = e.touches[0].clientY - startY;
      if (state === "maybe") {
        const dx = Math.abs(e.touches[0].clientX - startX);
        if (dy < -4 || dx > 8) {
          state = "scroll"; // scrolling the content, or a sideways row of chips
          return;
        }
        if (dy > 6 && dy > dx) state = "drag";
        else return;
      }
      e.preventDefault();
      set(Math.max(0, dy), false);
    };
    const end = (e: TouchEvent) => {
      if (state === "drag") {
        noClickUntil = performance.now() + 400; // the lift after a drag is not a tap
        const speed = dy / Math.max(1, performance.now() - startT);
        if (e.type === "touchend" && (dy > Math.min(140, el.offsetHeight * 0.25) || (dy > 30 && speed > 0.6))) {
          set(el.offsetHeight, true);
          timer = window.setTimeout(() => close.current(), 200);
        } else set(0, true);
      }
      state = "idle";
    };
    const click = (e: MouseEvent) => {
      if (performance.now() < noClickUntil) {
        e.stopPropagation();
        e.preventDefault();
      }
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    el.addEventListener("click", click, true);
    return () => {
      window.clearTimeout(timer);
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
      el.removeEventListener("click", click, true);
    };
  }, []);

  return (
    <div
      className={`fixed inset-x-0 top-0 z-50 flex h-full flex-col justify-end bg-black/55 backdrop-blur-[2px] ${keyboard ? "pt-2" : "pt-[calc(env(safe-area-inset-top)+44px)]"}`}
      style={area ? { top: area.top, height: area.height } : undefined}
      onClick={() => close.current()}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`anim-sheet mx-auto flex w-full max-w-md flex-col overflow-hidden rounded-t-[28px] border-t border-line bg-night-2 shadow-[0_-20px_60px_rgba(0,0,0,0.5)] ${tall ? "h-full" : "max-h-full"}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative flex h-11 shrink-0 cursor-grab touch-none items-start justify-center pt-2.5">
          <div className="h-1.5 w-10 rounded-full bg-white/20" />
          <button
            onClick={() => close.current()}
            aria-label={t("閉じる", "Close")}
            title={t("閉じる", "Close")}
            className="press absolute top-1.5 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/8 text-white/70 active:bg-white/15 [&_svg]:h-5 [&_svg]:w-5"
          >
            {Icon.close}
          </button>
        </div>
        <div
          ref={body}
          className={`no-scrollbar min-h-0 flex-1 overscroll-contain overflow-y-auto px-5 ${keyboard ? "pb-4" : "safe-bottom pb-6"}`}
          onFocus={(e) => {
            // Once the keyboard is up, bring the field being typed in into view.
            const el = e.target;
            if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) window.setTimeout(() => el.scrollIntoView({ block: "nearest" }), 350);
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

export function Section({ title, right, children, className = "" }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`mt-7 ${className}`}>
      {(title || right) && (
        <div className="mb-3 flex items-end justify-between gap-3 px-1">
          {title && <h2 className="text-[13px] font-extrabold tracking-[0.12em] text-mute uppercase">{title}</h2>}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Toggle({ label, hint, value, onChange, disabled }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      role="switch"
      aria-checked={value}
      disabled={disabled}
      onClick={() => {
        haptic.tap();
        onChange(!value);
      }}
      className="flex w-full items-center gap-3 py-3 text-left disabled:opacity-40"
    >
      <span className="flex-1">
        <span className="block font-bold">{label}</span>
        {hint && <span className="mt-0.5 block text-xs leading-snug text-mute">{hint}</span>}
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${value ? "grad-fire" : "bg-white/10"}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${value ? "left-6" : "left-1"}`} />
      </span>
    </button>
  );
}

/** Screen header for overlays: back button, title, optional action. */
export function TopBar({ title, onBack, right }: { title: ReactNode; onBack: () => void; right?: ReactNode }) {
  const t = useT();
  return (
    <header className="safe-top sticky top-0 z-20 bg-night/85 backdrop-blur-md">
      <div className="flex h-14 items-center gap-1 px-2">
        <IconButton label={t("戻る", "Back")} onClick={onBack}>
          {Icon.back}
        </IconButton>
        <h1 className="min-w-0 flex-1 truncate text-lg font-black">{title}</h1>
        {right}
      </div>
    </header>
  );
}

// --- Bits ----------------------------------------------------------------------

export function Stars({ n, className = "text-base" }: { n: number; className?: string }) {
  return (
    <span className={`leading-none tracking-tight ${className}`} aria-label={`${n} / 3`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={i < n ? "text-amber drop-shadow-[0_0_6px_rgba(255,200,87,0.6)]" : "text-white/15"}>
          ★
        </span>
      ))}
    </span>
  );
}

export function Hearts({ n, max = 3 }: { n: number; max?: number }) {
  return (
    <div className="flex gap-1" aria-label={`${n} hearts`}>
      {Array.from({ length: max }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" className={`h-6 w-6 transition ${i < n ? "text-rose drop-shadow-[0_0_6px_rgba(255,107,129,0.6)]" : "text-white/12"}`} fill="currentColor" aria-hidden="true">
          <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z" />
        </svg>
      ))}
    </div>
  );
}

export function Bar({ value, className = "", color = "grad-fire" }: { value: number; className?: string; color?: string }) {
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-white/8 ${className}`}>
      <div className={`h-full rounded-full transition-[width] duration-500 ${color}`} style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  );
}

/** Circular gauge (memory). */
export function Ring({ value, size = 112, stroke = 10, children }: { value: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f3ff9a" />
            <stop offset="100%" stopColor="#5ee6b0" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#ringGrad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.max(0, Math.min(1, value)))}
          style={{ transition: "stroke-dashoffset 0.9s cubic-bezier(0.2,0.8,0.3,1)", filter: "drop-shadow(0 0 8px rgba(215,247,91,0.45))" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

/** A word's firefly: brightness = memory strength (0..1). */
/** A word's meter: how full it is, with a tick at the line where the word comes back into the games. */
export function Meter({ value, label, className = "" }: { value: number; label: string; className?: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)} className={`relative h-2 rounded-full bg-white/8 ${className}`}>
      <div className={`h-full rounded-full transition-[width] duration-500 ${v <= LINE ? "bg-amber/70" : "grad-fire"}`} style={{ width: `${v * 100}%` }} />
      <span className="absolute -top-[3px] -bottom-[3px] w-[2px] -translate-x-1/2 rounded-full bg-white/55" style={{ left: `${LINE * 100}%` }} />
    </div>
  );
}

export function GlowDot({ glow, className = "" }: { glow: number; className?: string }) {
  return <span className={`glow-dot inline-block shrink-0 ${className}`} style={{ "--g": glow.toFixed(2) } as CSSProperties} aria-hidden="true" />;
}

/** An example sentence with the word highlighted ("I {ate} it."), or blanked out. */
export function Sentence({ text, blank = false, className = "" }: { text: string; blank?: boolean; className?: string }) {
  const m = parseMarked(text);
  if (!m) return <span className={className}>{text}</span>;
  return (
    <span className={className}>
      {m.before}
      {blank ? (
        <span className="mx-0.5 inline-block min-w-[3.2em] translate-y-[0.1em] border-b-2 border-dashed border-fire/80 align-baseline">&nbsp;</span>
      ) : (
        <mark className="w">{m.target}</mark>
      )}
      {m.after}
    </span>
  );
}

export function Toast({ text, onDone }: { text: string; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 2400);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-28 z-[70] flex justify-center px-6" role="status">
      <div className="anim-pop glass rounded-full px-5 py-2.5 text-center text-sm font-bold shadow-xl">{text}</div>
    </div>
  );
}

/** Soft drifting fireflies behind a screen. */
export function Fireflies({ n = 9, className = "" }: { n?: number; className?: string }) {
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const x = (i * 37 + 11) % 100;
        const y = (i * 53 + 7) % 100;
        return (
          <span
            key={i}
            className="firefly"
            style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${-(i * 1.7)}s, ${-(i * 0.9)}s`, animationDuration: `${12 + (i % 5) * 2}s, ${3.5 + (i % 4)}s` }}
          />
        );
      })}
    </div>
  );
}

/** 覚えろ Andy wordmark. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-baseline gap-1.5 font-black tracking-tight whitespace-nowrap ${className}`}>
      <span className="jp text-grad">覚えろ</span>
      <span>Andy</span>
    </span>
  );
}

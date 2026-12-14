import { useEffect, useMemo, useRef, useState } from "react";
import type { GameProps } from "../context";
import { sfx } from "../lib/audio";
import { haptic } from "../lib/haptics";
import { useT } from "../lib/i18n";
import { textDecoys } from "../lib/questions";
import { randRange, shuffle } from "../lib/random";
import { rowJa, type Item, type Session } from "../lib/session";
import { speak } from "../lib/speech";
import { GameIntro, GameTop } from "./chrome";

interface Tile {
  text: string;
  hw: number; // half width of the pill
  fs: number; // font size
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  phase: number;
  target: boolean;
  wave: number;
  ghost: boolean;
  launched: boolean;
  launchAt: number;
}
interface Half {
  tile: Tile;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  angle: number;
  side: 1 | -1;
  life: number;
  bad: boolean;
}
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  color: string;
}
interface Float {
  text: string;
  x: number;
  y: number;
  life: number;
  color: string;
}

const MAX_HEARTS = 3;

/** The words to slice, each once (or more often when there are only a few). */
function buildTargets(s: Session): Item[] {
  const reps = s.items.length <= 2 ? 3 : s.items.length <= 5 ? 2 : 1;
  const out: Item[] = [];
  for (let r = 0; r < reps; r++) out.push(...shuffle(s.items));
  const q = out.slice(0, 12);
  for (let i = 1; i < q.length; i++) if (q[i].id === q[i - 1].id && i + 1 < q.length) [q[i], q[i + 1]] = [q[i + 1], q[i]];
  return q;
}

/** What a decoy word means, to teach something even from a wrong slice. */
function jaOf(s: Session, text: string): string {
  const k = text.toLowerCase();
  return s.pool.find((i) => i.text.toLowerCase() === k)?.ja ?? rowJa(s.idx.byKey.get(k)?.ja ?? "");
}

// --- geometry helpers ------------------------------------------------------------------

const pointSeg = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};
const cross = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
function segSeg(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number) {
  const d1 = cross(cx, cy, dx, dy, ax, ay);
  const d2 = cross(cx, cy, dx, dy, bx, by);
  const d3 = cross(ax, ay, bx, by, cx, cy);
  const d4 = cross(ax, ay, bx, by, dx, dy);
  if (d1 * d2 < 0 && d3 * d4 < 0) return 0;
  return Math.min(pointSeg(ax, ay, cx, cy, dx, dy), pointSeg(bx, by, cx, cy, dx, dy), pointSeg(cx, cy, ax, ay, bx, by), pointSeg(dx, dy, ax, ay, bx, by));
}

/**
 * Slice: a Japanese meaning appears and English words are tossed up as pills. Swipe through
 * the right one. Slicing a look-alike or letting the right word fall costs a heart.
 */
export default function Slice({ session, onDone, onQuit }: GameProps) {
  const t = useT();
  const targets = useMemo(() => buildTargets(session), [session]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [started, setStarted] = useState(false);
  const [hud, setHud] = useState({ target: null as Item | null, hearts: MAX_HEARTS, score: 0, combo: 0, done: 0, flash: 0, note: null as string | null, good: null as string | null });
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (!started) return;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let W = 0;
    let H = 0;
    let HH = 26; // half height of a pill
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      W = rect.width;
      H = rect.height;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      HH = Math.max(22, Math.min(30, Math.min(W, H) * 0.062));
    };
    resize();
    window.addEventListener("resize", resize);
    const uiFont = getComputedStyle(document.body).fontFamily;

    const speed = 0.78 + session.difficulty * 0.07;
    const tiles: Tile[] = [];
    const halves: Half[] = [];
    const particles: Particle[] = [];
    const floats: Float[] = [];
    const trail: { x: number; y: number; t: number }[] = [];
    const results: Record<string, boolean> = {};
    let hearts = MAX_HEARTS;
    let score = 0;
    let combo = 0;
    let maxCombo = 0;
    let correct = 0;
    let waveNo = -1;
    let clean = true; // no mistake in this wave yet
    let resolved = true;
    let nextAt = performance.now() + 500;
    let shakeUntil = 0;
    let ended = false;
    let endAt = 0;
    let current: Item | null = null;
    let note: string | null = null;
    let good: string | null = null;
    let flash = 0;
    const push = () => setHud({ target: current, hearts, score, combo, done: Math.max(0, waveNo + (resolved ? 1 : 0)), flash, note, good });
    const g = () => H * 1.05 * speed * speed;

    const measure = (text: string) => {
      let fs = HH * 0.92;
      ctx.font = `800 ${fs}px ${uiFont}`;
      let w = ctx.measureText(text).width;
      const max = W * 0.72 - HH * 1.6;
      if (w > max) {
        fs *= max / w;
        w = max;
      }
      return { hw: Math.max(HH * 1.6, w / 2 + HH * 0.85), fs };
    };

    function launch(now: number) {
      waveNo++;
      if (waveNo >= targets.length) {
        ended = true;
        endAt = now + 800;
        return;
      }
      current = targets[waveNo];
      note = null;
      good = null;
      clean = true;
      resolved = false;
      const n = Math.min(3, 2 + (session.difficulty >= 2 ? 1 : 0) + (waveNo > targets.length / 2 && session.difficulty >= 1 ? 1 : 0));
      const words = shuffle([current.text, ...textDecoys(session, current, n)]);
      const lanes = shuffle(words.map((_, i) => (i + 0.5) / words.length));
      words.forEach((text, i) => {
        const { hw, fs } = measure(text);
        const x = Math.max(hw + 6, Math.min(W - hw - 6, 0.14 * W + lanes[i] * 0.72 * W));
        const apex = randRange(0.38, 0.56) * H;
        tiles.push({
          text,
          hw,
          fs,
          x,
          y: H + HH * 2,
          vx: (W / 2 - x) * randRange(0.04, 0.16),
          vy: -Math.sqrt(2 * g() * (H + HH * 2 - apex)),
          rot: randRange(-0.12, 0.12),
          phase: randRange(0, Math.PI * 2),
          target: text === current!.text,
          wave: waveNo,
          ghost: false,
          launched: false,
          launchAt: now + (i * randRange(240, 380)) / speed,
        });
      });
      sfx.swish();
      push();
    }
    const resolve = (now: number) => {
      resolved = true;
      for (const tl of tiles) if (tl.wave === waveNo) tl.ghost = true;
      nextAt = now + 800;
    };
    const burst = (x: number, y: number, colors: string[], n = 16) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = randRange(90, 360);
        particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, life: randRange(0.4, 0.85), size: randRange(2, 6), color: colors[i % colors.length] });
      }
    };
    const split = (tl: Tile, angle: number, bad: boolean) => {
      const nx = -Math.sin(angle);
      const ny = Math.cos(angle);
      for (const side of [1, -1] as const)
        halves.push({ tile: tl, x: tl.x, y: tl.y, vx: tl.vx * 0.4 + nx * side * 120, vy: Math.min(tl.vy, 0) * 0.3 + ny * side * 120 - 60, rot: tl.rot, vr: side * randRange(1.5, 3), angle: angle - tl.rot, side, life: 1.2, bad });
    };
    const lose = (now: number) => {
      hearts--;
      combo = 0;
      shakeUntil = now + 260;
      flash++;
      sfx.wrong();
      haptic.bad();
      if (hearts <= 0) {
        ended = true;
        endAt = now + 1000;
        resolve(now);
      }
    };

    function slice(tl: Tile, angle: number, now: number) {
      tiles.splice(tiles.indexOf(tl), 1);
      const item = current!;
      if (tl.target) {
        combo++;
        maxCombo = Math.max(maxCombo, combo);
        if (clean) correct++;
        const quick = tl.vy < 0;
        const mult = Math.min(3, 1 + Math.floor(combo / 3) * 0.5);
        const pts = Math.round((100 + (quick ? 50 : 0)) * mult);
        score += pts;
        if (!(item.id in results)) results[item.id] = clean;
        split(tl, angle, false);
        burst(tl.x, tl.y, combo >= 5 ? ["#f3ff9a", "#d7f75b", "#fffbe0"] : ["#d7f75b", "#5ee6b0", "#ffc857"], 20);
        floats.push({ text: `+${pts}${mult > 1 ? ` ×${mult}` : ""}`, x: tl.x, y: tl.y - HH - 10, life: 1, color: "#e9ff8f" });
        good = `${item.text} = ${item.ja}`;
        sfx.slice(combo);
        haptic.tap();
        speak(item.text); // after the slice sound
        resolve(now);
      } else {
        clean = false;
        results[item.id] = false;
        split(tl, angle, true);
        burst(tl.x, tl.y, ["#5d6f68", "#3c4a45"], 12);
        const ja = jaOf(session, tl.text);
        floats.push({ text: `✗ ${tl.text}`, x: tl.x, y: tl.y - HH - 10, life: 1.3, color: "#ff9db0" });
        note = ja ? `${tl.text} = ${ja}` : t(`${tl.text} ではありません`, `Not ${tl.text}`);
        lose(now);
      }
      push();
    }

    function miss(now: number) {
      const item = current!;
      results[item.id] = false;
      note = t(`正解は ${item.text}（${item.ja}）`, `It was ${item.text} (${item.ja})`);
      resolve(now);
      lose(now);
      speak(item.text); // after the buzzer
      push();
    }

    let down = false;
    const pos = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    // Does the swipe from (ax,ay) to (bx,by) cross the pill? (Pills are capsules, tilted a little.)
    const crosses = (tl: Tile, ax: number, ay: number, bx: number, by: number) => {
      const c = Math.cos(-tl.rot);
      const s = Math.sin(-tl.rot);
      const lx = (x: number, y: number) => (x - tl.x) * c - (y - tl.y) * s;
      const ly = (x: number, y: number) => (x - tl.x) * s + (y - tl.y) * c;
      const core = Math.max(0, tl.hw - HH);
      return segSeg(lx(ax, ay), ly(ax, ay), lx(bx, by), ly(bx, by), -core, 0, core, 0) <= HH * 1.1;
    };
    const hit = (ax: number, ay: number, bx: number, by: number) => {
      if (ended) return;
      const now = performance.now();
      const angle = ax === bx && ay === by ? Math.random() * Math.PI : Math.atan2(by - ay, bx - ax);
      for (const tl of [...tiles]) {
        if (tl.ghost || !tl.launched) continue;
        if (crosses(tl, ax, ay, bx, by)) {
          slice(tl, angle, now);
          if (!tl.target) break;
        }
      }
    };
    const onDown = (e: PointerEvent) => {
      down = true;
      canvas.setPointerCapture(e.pointerId);
      const p = pos(e);
      trail.length = 0;
      trail.push({ ...p, t: performance.now() });
      hit(p.x, p.y, p.x, p.y);
    };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const p = pos(e);
      const prev = trail[trail.length - 1];
      trail.push({ ...p, t: performance.now() });
      if (prev) hit(prev.x, prev.y, p.x, p.y);
    };
    const onUp = () => (down = false);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__slice = { tiles, get HH() { return HH; } };

    const pill = (hw: number) => {
      const r = HH;
      ctx.beginPath();
      ctx.moveTo(-hw + r, -r);
      ctx.lineTo(hw - r, -r);
      ctx.arc(hw - r, 0, r, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(-hw + r, r);
      ctx.arc(-hw + r, 0, r, Math.PI / 2, (3 * Math.PI) / 2);
      ctx.closePath();
    };
    const drawTile = (tl: Tile, x: number, y: number, rot: number, alpha: number, bad = false) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(rot);
      pill(tl.hw);
      const grd = ctx.createLinearGradient(0, -HH, 0, HH);
      grd.addColorStop(0, bad ? "#5d6f68" : "#fffdf3");
      grd.addColorStop(1, bad ? "#38443f" : "#e7e0c6");
      ctx.fillStyle = grd;
      ctx.shadowColor = bad ? "transparent" : "rgba(215,247,91,0.42)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 4;
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.fillStyle = bad ? "#c9d3ce" : "#10201b";
      ctx.font = `800 ${tl.fs}px ${uiFont}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tl.text, 0, HH * 0.06);
      ctx.restore();
    };

    let last = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const G = g();
      if (!ended && resolved && now >= nextAt) launch(now);
      if (ended && now >= endAt) {
        onDoneRef.current({ score, correct, total: targets.length, failed: hearts <= 0, results, maxCombo });
        return;
      }
      for (let i = tiles.length - 1; i >= 0; i--) {
        const tl = tiles[i];
        if (!tl.launched) {
          if (now >= tl.launchAt) tl.launched = true;
          else continue;
        }
        tl.vy += G * dt * (tl.ghost ? 2.2 : 1);
        tl.x += tl.vx * dt;
        tl.y += tl.vy * dt;
        tl.phase += dt * 2.2;
        tl.rot = Math.sin(tl.phase) * 0.12;
        if (tl.y > H + HH * 3 && tl.vy > 0) {
          tiles.splice(i, 1);
          if (tl.target && !tl.ghost && !ended) miss(now);
        }
      }
      for (let i = halves.length - 1; i >= 0; i--) {
        const h = halves[i];
        h.vy += G * dt;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.rot += h.vr * dt;
        h.life -= dt;
        if (h.life <= 0) halves.splice(i, 1);
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vy += G * 0.6 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = floats.length - 1; i >= 0; i--) {
        floats[i].life -= dt;
        floats[i].y -= 28 * dt;
        if (floats[i].life <= 0) floats.splice(i, 1);
      }
      while (trail.length && now - trail[0].t > 150) trail.shift();

      ctx.save();
      ctx.clearRect(0, 0, W, H);
      if (now < shakeUntil) ctx.translate(randRange(-7, 7), randRange(-7, 7));
      for (const tl of tiles) if (tl.launched) drawTile(tl, tl.x, tl.y, tl.rot, tl.ghost ? 0.2 : 1);
      for (const h of halves) {
        const ext = Math.max(h.tile.hw, HH) * 1.6;
        ctx.save();
        ctx.translate(h.x, h.y);
        ctx.rotate(h.rot + h.angle);
        ctx.beginPath();
        ctx.rect(-ext, h.side === 1 ? 0 : -ext, ext * 2, ext);
        ctx.clip();
        ctx.rotate(-h.angle);
        drawTile(h.tile, 0, 0, 0, Math.min(1, h.life * 1.5), h.bad);
        ctx.restore();
      }
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life * 1.4);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (trail.length > 1) {
        ctx.lineCap = "round";
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1];
          const b = trail[i];
          const k = i / trail.length;
          ctx.strokeStyle = `rgba(243,255,190,${0.2 + k * 0.75})`;
          ctx.shadowColor = "#d7f75b";
          ctx.shadowBlur = 16;
          ctx.lineWidth = 2 + k * 8;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
      }
      for (const f of floats) {
        ctx.globalAlpha = Math.min(1, f.life * 2);
        ctx.textAlign = "center";
        ctx.font = `900 18px ${uiFont}`;
        ctx.strokeStyle = "rgba(6,14,12,0.75)";
        ctx.lineWidth = 4;
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
    };
  }, [started, targets, session, t]);

  const cur = hud.target;
  return (
    <div className="relative flex h-full flex-col">
      <GameTop game="slice" onQuit={onQuit} progress={hud.done / targets.length} score={hud.score} combo={hud.combo} hearts={hud.hearts} maxHearts={MAX_HEARTS} />
      <div className="pointer-events-none relative z-10 px-4">
        <div className="glass rounded-3xl px-4 py-3 text-center">
          <div className="text-[11px] font-black tracking-[0.18em] text-mute uppercase">{cur ? t("この意味の単語を斬れ！", "Slice the word that means") : t("準備して…", "Get ready…")}</div>
          <div key={hud.done} className="jp anim-pop mt-1 text-[28px] leading-tight font-black">
            {cur ? cur.ja : "…"}
          </div>
          {cur?.en && <div className="mt-0.5 line-clamp-1 text-xs font-bold text-mute">{cur.en}</div>}
        </div>
        <div className="mt-2 flex min-h-6 justify-center">
          {hud.note ? (
            <div className="anim-up jp rounded-full bg-rose/15 px-3 py-1 text-center text-sm font-bold text-[#ffb3bf]">{hud.note}</div>
          ) : hud.good ? (
            <div className="anim-up jp rounded-full bg-mint/12 px-3 py-1 text-center text-sm font-bold text-mint">✓ {hud.good}</div>
          ) : null}
        </div>
      </div>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" aria-label={t("単語が飛んでくるエリア。指でなぞって斬る", "Play area: swipe through the right word")} />
      {hud.flash > 0 && <div key={hud.flash} className="anim-flash pointer-events-none absolute inset-0 bg-rose" />}
      {!started && (
        <GameIntro game="slice" onStart={() => setStarted(true)} onQuit={onQuit}>
          {t("上に出る日本語の意味の英単語が飛んできます。", "A Japanese meaning appears and English words fly up.")} <b className="text-white">{t("指でなぞって正しい単語を斬ろう！", "Swipe through the right word!")}</b>{" "}
          {t("似ている単語を斬ったり、正解を落としたりするとハートが減ります。", "Slicing a look-alike or letting the right word drop costs a heart.")}
        </GameIntro>
      )}
    </div>
  );
}

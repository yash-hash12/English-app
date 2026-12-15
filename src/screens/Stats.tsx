import { useState } from "react";
import { useApp } from "../context";
import { useT, type T } from "../lib/i18n";
import { status } from "../lib/memory";
import { sourceOf } from "../lib/sources";
import { activeDays, lastDays, mostMissed, sourceCounts, sum } from "../lib/stats";
import { liveStreak, useProgress, type DayLog } from "../lib/store";
import { Section } from "../components/ui";

// Single-series charts use one validated mark color (inside the dark lightness band, ≥3:1 on the card).
const BAR = "#78ab37";
const BAR_HOVER = "#8cc045";

export default function Stats() {
  const { openWord } = useApp();
  const t = useT();
  const p = useProgress();
  const now = Date.now();
  const week = lastDays(p, 7, now);
  const total = sum(week.map((d) => d.log));
  const acc = total.a ? Math.round((total.c / total.a) * 100) : 0;
  const words = Object.keys(p.words);
  const sentences = words.reduce((n, k) => n + (p.words[k].mine?.length ?? 0), 0);
  const missed = mostMissed(p, 6);
  const sources = sourceCounts(p);
  const streak = liveStreak(p, now);

  // Memory buckets in order of strength.
  const buckets: [string, number][] = [
    [t("新しい", "New"), 0],
    [t("復習", "To check"), 0],
    [t("覚え始め（3日お休み）", "Learning (resting 3 days)"), 0],
    [t("覚えた（2週間〜1か月）", "Remembered (2 weeks–1 month)"), 0],
    [t("完璧（3か月〜）", "Mastered (3 months+)"), 0],
  ];
  for (const k of words) {
    const r = p.srs[k];
    const st = status(r, now);
    if (st === "new") buckets[0][1]++;
    else if (st === "fading") buckets[1][1]++;
    else if (r.box <= 1) buckets[2][1]++;
    else if (r.box <= 3) buckets[3][1]++;
    else buckets[4][1]++;
  }

  return (
    <div className="no-scrollbar h-full overflow-y-auto px-5 pb-36">
      <header className="safe-top pt-5">
        <h1 className="text-3xl font-black tracking-tight">{t("記録", "Stats")}</h1>
        <div className="text-sm font-bold text-mute">{t(`過去30日で${activeDays(p, 30, now)}日練習しました`, `Practised on ${activeDays(p, 30, now)} of the last 30 days`)}</div>
      </header>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <Tile label={t("連続日数", "Day streak")} value={`🔥 ${streak}`} sub={t(`最高 ${p.streak.best}日`, `Best ${p.streak.best}`)} />
        <Tile label={t("単語", "Words")} value={`${words.length}`} sub={t(`今週 +${total.n}`, `+${total.n} this week`)} />
        <Tile label={t("自分で書いた文", "My sentences")} value={`${sentences}`} sub="Use it!" />
        <Tile label="XP" value={p.xp.toLocaleString()} sub={t(`${p.stats.games}ゲーム`, `${p.stats.games} games`)} />
      </div>

      <Section title={t("今週の回答数", "Answers this week")}>
        <div className="glass rounded-[24px] p-4">
          <WeekChart days={week} goal={p.settings.dailyGoal} t={t} lang={p.settings.lang} />
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3 text-center">
            <Mini value={`${total.g}`} label={t("ゲーム", "games")} />
            <Mini value={total.a ? `${acc}%` : "–"} label={t("正解率", "correct")} />
            <Mini value={`${total.u}`} label={t("書いた文", "sentences")} />
          </div>
        </div>
      </Section>

      {words.length > 0 && (
        <Section title={t("記憶の強さ", "Memory strength")}>
          <div className="glass flex flex-col gap-3 rounded-[24px] p-4">
            {buckets.map(([name, n]) => (
              <MeterRow key={name} name={name} n={n} max={words.length} />
            ))}
          </div>
        </Section>
      )}

      {missed.length > 0 && (
        <Section title={t("よく間違える単語", "Words you miss most")}>
          <div className="flex flex-col gap-2">
            {missed.map((k) => (
              <button key={k} onClick={() => openWord(k)} className="press glass flex items-center gap-3 rounded-2xl px-4 py-3 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-extrabold">{p.words[k].text}</span>
                  <span className="jp block truncate text-[13px] text-mute">{p.words[k].ja}</span>
                </span>
                <span className="text-sm font-bold text-mute tabular-nums">
                  ✗{p.srs[k].wrong} ✓{p.srs[k].right}
                </span>
              </button>
            ))}
          </div>
        </Section>
      )}

      {sources.length > 0 && (
        <Section title={t("単語を見つけた場所", "Where your words come from")}>
          <div className="glass flex flex-col gap-3 rounded-[24px] p-4">
            {sources.map(([id, n]) => {
              const s = sourceOf(id);
              return <MeterRow key={id} name={s ? `${s.emoji} ${t(...s.name)}` : id} n={n} max={sources[0][1]} />;
            })}
          </div>
        </Section>
      )}

      {words.length === 0 && <p className="mt-10 text-center text-sm text-mute">{t("単語を追加して遊ぶと、ここに記録が出てきます。", "Add words and play: your progress shows up here.")}</p>}
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="glass rounded-2xl px-4 py-3">
      <div className="text-xs font-bold text-mute">{label}</div>
      <div className="mt-0.5 text-2xl font-black">{value}</div>
      {sub && <div className="text-[11px] font-bold text-dim">{sub}</div>}
    </div>
  );
}

function Mini({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <div className="text-lg font-black">{value}</div>
      <div className="text-[11px] font-bold text-mute">{label}</div>
    </div>
  );
}

/** A name, a bar and a figure per row; bars share one scale. */
function MeterRow({ name, n, max }: { name: string; n: number; max: number }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-[42%] shrink-0 truncate font-bold text-white/85">{name}</span>
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/6">
        <span className="block h-full rounded-full" style={{ width: `${max ? (n / max) * 100 : 0}%`, background: BAR, minWidth: n ? 4 : 0 }} />
      </span>
      <span className="w-8 shrink-0 text-right font-black tabular-nums">{n}</span>
    </div>
  );
}

/** Answers per day for the last 7 days, with the daily goal as a reference line. */
function WeekChart({ days, goal, t, lang }: { days: { key: string; date: Date; log: DayLog }[]; goal: number; t: T; lang: string }) {
  const [sel, setSel] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const W = 320;
  const H = 150;
  const top = 18;
  const bottom = 24;
  const plotH = H - top - bottom;
  const maxV = Math.max(goal, ...days.map((d) => d.log.a));
  const yMax = Math.ceil((maxV * 1.1) / 10) * 10 || 10;
  const y = (v: number) => top + plotH - (v / yMax) * plotH;
  const band = W / days.length;
  const bw = Math.min(24, band * 0.5);
  const fmtDay = (d: Date) => d.toLocaleDateString(lang === "ja" ? "ja-JP" : "en-US", { weekday: "short" });
  const fmtDate = (d: Date) => d.toLocaleDateString(lang === "ja" ? "ja-JP" : "en-US", { month: "numeric", day: "numeric", weekday: "short" });
  const shown = sel ?? days.length - 1;
  const d = days[shown];

  return (
    <div>
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="text-sm" aria-live="polite">
          <span className="font-black">{d.log.a}</span> <span className="text-mute">{t("問", "answers")}</span>
          <span className="ml-2 text-xs text-mute">
            {sel === null ? t("今日", "Today") : fmtDate(d.date)}
            {d.log.a ? ` · ${t("正解", "correct")} ${Math.round((d.log.c / d.log.a) * 100)}%` : ""}
            {d.log.n ? ` · +${d.log.n}${t("語", " words")}` : ""}
          </span>
        </div>
        <button onClick={() => setTable(!table)} className="shrink-0 rounded-lg bg-white/6 px-2 py-1 text-[11px] font-bold text-mute">
          {table ? t("グラフ", "Chart") : t("表", "Table")}
        </button>
      </div>

      {table ? (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-mute">
              <th className="py-1 font-bold">{t("日", "Day")}</th>
              <th className="py-1 text-right font-bold">{t("回答", "Answers")}</th>
              <th className="py-1 text-right font-bold">{t("正解", "Correct")}</th>
              <th className="py-1 text-right font-bold">{t("追加", "Added")}</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {days.map((x) => (
              <tr key={x.key} className="border-t border-line">
                <td className="py-1.5">{fmtDate(x.date)}</td>
                <td className="py-1.5 text-right font-bold">{x.log.a}</td>
                <td className="py-1.5 text-right">{x.log.c}</td>
                <td className="py-1.5 text-right">{x.log.n}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={t("今週の回答数のグラフ", "Chart of answers this week")}>
          {/* gridlines */}
          {[0, yMax / 2, yMax].map((v) => (
            <g key={v}>
              <line x1={0} x2={W} y1={y(v)} y2={y(v)} stroke="rgba(255,255,255,0.07)" strokeWidth={1} />
              {v > 0 && (
                <text x={W} y={y(v) - 3} textAnchor="end" fontSize={9} fill="#93a59d" style={{ fontVariantNumeric: "tabular-nums" }}>
                  {v}
                </text>
              )}
            </g>
          ))}
          {/* goal */}
          <line x1={0} x2={W - 30} y1={y(goal)} y2={y(goal)} stroke="#e3dcc2" strokeOpacity={0.55} strokeWidth={1} strokeDasharray="3 3" />
          <text x={2} y={y(goal) - 4} fontSize={9} fill="#e3dcc2" fillOpacity={0.8}>
            {t(`目標 ${goal}`, `goal ${goal}`)}
          </text>
          {days.map((x, i) => {
            const cx = band * i + band / 2;
            const v = x.log.a;
            const h = Math.max(0, y(0) - y(v));
            const r = Math.min(4, h);
            const left = cx - bw / 2;
            const active = i === shown;
            const path = h > 0 ? `M${left},${y(0)} V${y(v) + r} Q${left},${y(v)} ${left + r},${y(v)} H${left + bw - r} Q${left + bw},${y(v)} ${left + bw},${y(v) + r} V${y(0)} Z` : "";
            return (
              <g
                key={x.key}
                role="button"
                tabIndex={0}
                aria-label={`${fmtDate(x.date)}: ${v}`}
                onClick={() => setSel(i === days.length - 1 ? null : i)}
                onFocus={() => setSel(i === days.length - 1 ? null : i)}
                onPointerEnter={() => setSel(i === days.length - 1 ? null : i)}
                style={{ cursor: "pointer", outline: "none" }}
              >
                <rect x={band * i} y={0} width={band} height={H} fill="transparent" />
                {path && <path d={path} fill={active ? BAR_HOVER : BAR} />}
                {!h && <line x1={left} x2={left + bw} y1={y(0) - 1} y2={y(0) - 1} stroke="rgba(255,255,255,0.18)" strokeWidth={2} strokeLinecap="round" />}
                {active && v > 0 && (
                  <text x={cx} y={y(v) - 5} textAnchor="middle" fontSize={11} fontWeight={800} fill="#eef6ef">
                    {v}
                  </text>
                )}
                <text x={cx} y={H - 6} textAnchor="middle" fontSize={10} fontWeight={i === days.length - 1 ? 900 : 600} fill={i === days.length - 1 ? "#eef6ef" : "#93a59d"}>
                  {i === days.length - 1 ? t("今日", "Today") : fmtDay(x.date)}
                </text>
              </g>
            );
          })}
          <line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke="rgba(255,255,255,0.14)" strokeWidth={1} />
        </svg>
      )}
    </div>
  );
}

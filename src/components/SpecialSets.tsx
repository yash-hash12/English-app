import { useMemo, useState } from "react";
import { GAMES, useApp } from "../context";
import { COLLOC_SETS, GROUPS, MINE, type CollocGroup } from "../content/collocations";
import { PHRASE_SETS } from "../content/phrases";
import { SOUND_SETS } from "../content/sounds";
import { MIN_MINE, myCollocs } from "../lib/colloc";
import { useT } from "../lib/i18n";
import type { SpecialGame } from "../lib/session";
import { TRAP_SETS, specialProgress, specialStars } from "../lib/special";
import { canListen, canSpeak } from "../lib/speech";
import { useProgress } from "../lib/store";
import { Icon, Sheet, Stars } from "./ui";

const ORDER: SpecialGame[] = ["colloc", "sounds", "trap", "phrase"];

/** The special trainings: collocations, sounds (minimal pairs), katakana traps and phrasal verbs. */
export default function SpecialSets({ layout = "row" }: { layout?: "row" | "stack" }) {
  const t = useT();
  const p = useProgress();
  const [open, setOpen] = useState<SpecialGame | null>(null);
  return (
    <>
      <div className={layout === "row" ? "no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 pb-1" : "flex flex-col gap-3"}>
        {ORDER.map((g) => {
          const m = GAMES[g];
          const [got, max] = specialProgress(p, g);
          return (
            <button
              key={g}
              onClick={() => setOpen(g)}
              className={`press relative shrink-0 overflow-hidden rounded-[22px] p-4 text-left shadow-[0_14px_30px_-14px_rgba(0,0,0,0.7)] ${layout === "row" ? "h-32 w-44" : "flex h-24 w-full items-center gap-4"}`}
              style={{ background: `linear-gradient(140deg, ${m.from}, ${m.to})` }}
            >
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_0%,rgba(255,255,255,0.3),transparent_55%)]" />
              <span className={`jp pointer-events-none absolute leading-none text-white/25 ${layout === "row" ? "-right-1 -bottom-5 text-[80px]" : "right-3 -bottom-4 text-[76px]"}`}>{m.glyph}</span>
              <div className={`relative flex ${layout === "row" ? "h-full flex-col" : "flex-1 flex-col"}`}>
                <span className="text-[17px] leading-tight font-black text-white drop-shadow">{t(...m.name)}</span>
                <span className="mt-0.5 text-[11px] leading-snug font-bold text-white/90">{t(...m.tagline)}</span>
                <span className={`${layout === "row" ? "mt-auto" : "mt-1.5"} text-xs font-black text-white/95`}>
                  ★ {got} / {max}
                  {g === "colloc" && !got && <span className="ml-1.5 rounded-full bg-white/90 px-1.5 py-px text-[10px] text-ink">NEW</span>}
                </span>
              </div>
            </button>
          );
        })}
      </div>
      {open && <SetSheet key={open} game={open} onClose={() => setOpen(null)} onSwitch={setOpen} />}
    </>
  );
}

function SetSheet({ game, onClose, onSwitch }: { game: SpecialGame; onClose: () => void; onSwitch: (g: SpecialGame) => void }) {
  const t = useT();
  const { go } = useApp();
  const p = useProgress();
  const m = GAMES[game];
  const start = (set: string) => {
    onClose();
    go({ name: "special", game, set });
  };

  return (
    <Sheet onClose={onClose} tall label={t(...m.name)}>
      <div className="flex items-center gap-3">
        <div className="jp flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-3xl text-white" style={{ background: `linear-gradient(140deg, ${m.from}, ${m.to})` }}>
          {m.glyph}
        </div>
        <div>
          <h2 className="text-2xl font-black">{t(...m.name)}</h2>
          <p className="text-sm text-mute">{t(...m.tagline)}</p>
        </div>
      </div>

      {game === "sounds" && (
        <>
          <p className="mt-4 text-sm leading-relaxed text-white/85">
            {t("日本語にない音は、聞き分けられるようになると話すのも上手になります。", "Sounds that Japanese doesn't have get easier to say once you can hear them.")}
          </p>
          {!canSpeak() && <p className="mt-2 rounded-xl bg-rose/10 px-3 py-2 text-sm text-rose">{t("この端末では音声が使えません。", "Speech isn't available on this device.")}</p>}
          <div className="mt-4 flex flex-col gap-2.5">
            {SOUND_SETS.map((s) => (
              <div key={s.id} className="glass rounded-2xl p-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 min-w-11 items-center justify-center rounded-xl bg-white/8 px-2 text-sm font-black whitespace-nowrap">
                    {s.label[0]}·{s.label[1]}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-extrabold">{t(...s.name)}</div>
                    <div className="truncate text-xs text-mute">
                      {s.pairs
                        .slice(0, 3)
                        .map((x) => `${x.a} / ${x.b}`)
                        .join(" · ")}
                    </div>
                  </div>
                  <Stars n={Math.max(specialStars(p, "sounds", s.id), specialStars(p, "sounds", `${s.id}:say`))} className="text-sm" />
                </div>
                <div className="mt-2.5 flex gap-2">
                  <button disabled={!canSpeak()} onClick={() => start(s.id)} className="press flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-fire py-2.5 text-sm font-black text-ink disabled:opacity-40">
                    {Icon.speaker} {t("聞き分け", "Listen")}
                  </button>
                  {canListen() && (
                    <button onClick={() => start(`${s.id}:say`)} className="press flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/8 py-2.5 text-sm font-black">
                      <span className="[&_svg]:h-5 [&_svg]:w-5">{Icon.mic}</span> {t("言ってみる", "Say it")}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {game === "trap" && (
        <>
          <p className="mt-4 text-sm leading-relaxed text-white/85">
            {t(
              "マンション、クレーム、スマート…。英語っぽいのに、英語では意味が違ったり通じなかったりする言葉がたくさんあります。",
              "Mansion, claim, smart… Many katakana words look English but mean something else, or aren't English at all.",
            )}
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            {TRAP_SETS.map((s) => (
              <button key={s.id} onClick={() => start(s.id)} className="press glass flex flex-col items-center gap-1 rounded-2xl px-2 py-3">
                <span className="text-xs font-bold text-mute">{t("セット", "Set")}</span>
                <span className="text-2xl font-black">{s.n}</span>
                <span className="jp w-full truncate text-center text-[11px] text-mute">{s.items[0].kana}…</span>
                <Stars n={specialStars(p, "trap", s.id)} className="text-sm" />
              </button>
            ))}
          </div>
        </>
      )}

      {game === "phrase" && (
        <>
          <p className="mt-4 text-sm leading-relaxed text-white/85">
            {t(
              "動詞に up や out をつけると、別の意味になります。give up（諦める）や pick up（拾う）など、よく使う句動詞を練習しよう。",
              "A verb plus up, out or off can mean something new. Practise common phrasal verbs like give up and pick up.",
            )}
          </p>
          <div className="mt-4 flex flex-col gap-2.5">
            {PHRASE_SETS.map((s) => (
              <button key={s.id} onClick={() => start(s.id)} className="press glass flex items-center gap-3 rounded-2xl p-3 text-left">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet/20 text-lg font-black text-violet">↗</span>
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold">{t(...s.name)}</div>
                  <div className="truncate text-xs text-mute">
                    {s.items
                      .slice(0, 4)
                      .map((x) => `${x.v} ${x.p}`)
                      .join(" · ")}
                  </div>
                </div>
                <Stars n={specialStars(p, "phrase", s.id)} className="text-sm" />
              </button>
            ))}
          </div>
          {/* The word partners used to be here. */}
          <button onClick={() => onSwitch("colloc")} className="press mt-4 w-full rounded-2xl bg-white/5 px-4 py-3 text-left text-sm font-bold text-white/85">
            {t("make a mistake などの組み合わせは「コロケーション」にあります →", "Pairs like make a mistake are in Collocations →")}
          </button>
        </>
      )}

      {game === "colloc" && <CollocSets start={start} />}
    </Sheet>
  );
}

const GROUP_LOOK: Record<CollocGroup, { glyph: string; className: string }> = {
  verb: { glyph: "動", className: "bg-pink/20 text-pink" },
  adj: { glyph: "形", className: "bg-amber/20 text-amber" },
  prep: { glyph: "前", className: "bg-sky/20 text-sky" },
  work: { glyph: "仕", className: "bg-mint/20 text-mint" },
};

function CollocSets({ start }: { start: (set: string) => void }) {
  const t = useT();
  const { idx } = useApp();
  const p = useProgress();
  const mine = useMemo(() => myCollocs(p, idx).length, [p, idx]);
  const ready = mine >= MIN_MINE;
  return (
    <>
      <p className="mt-4 text-sm leading-relaxed text-white/85">
        {t(
          "コロケーションは、よく一緒に使う単語の組み合わせ。「大雨」は heavy rain、「薬を飲む」は take medicine。日本語のまま訳すと通じないことが多いので、セットで覚えよう。",
          "Collocations are words that usually go together: heavy rain, take medicine. Word-for-word translations often sound wrong, so learn them as a pair.",
        )}
      </p>
      <button onClick={() => start(MINE)} disabled={!ready} className="press mt-4 flex w-full items-center gap-3 rounded-2xl bg-fire/8 p-3 text-left ring-1 ring-fire/25 disabled:opacity-60">
        <span className="jp flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-fire/20 text-lg font-black text-fire">自</span>
        <div className="min-w-0 flex-1">
          <div className="font-extrabold">{t("自分の単語から", "From my words")}</div>
          <div className="text-xs leading-snug text-mute">
            {ready
              ? t(`単語帳の単語に合う組み合わせ ${mine}個から出題`, `${mine} that go with words you saved`)
              : t("単語を追加すると、その単語に合う組み合わせでここに練習ができます", "Add words, and the pairs that go with them show up here")}
          </div>
        </div>
        {ready && <Stars n={specialStars(p, "colloc", MINE)} className="text-sm" />}
      </button>
      {GROUPS.map((g) => (
        <div key={g.id} className="mt-5" role="group" aria-label={t(...g.name)}>
          <div className="mb-2 px-1 text-xs font-extrabold tracking-[0.12em] text-mute uppercase">{t(...g.name)}</div>
          <div className="flex flex-col gap-2.5">
            {COLLOC_SETS.filter((s) => s.group === g.id).map((s) => (
              <button key={s.id} onClick={() => start(s.id)} className="press glass flex items-center gap-3 rounded-2xl p-3 text-left">
                <span className={`jp flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-black ${GROUP_LOOK[g.id].className}`}>{GROUP_LOOK[g.id].glyph}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold">{t(...s.name)}</div>
                  <div className="truncate text-xs text-mute">
                    {s.items
                      .slice(0, 4)
                      .map((x) => x.c)
                      .join(" · ")}
                  </div>
                </div>
                <Stars n={specialStars(p, "colloc", s.id)} className="text-sm" />
              </button>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

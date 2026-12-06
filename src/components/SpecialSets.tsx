import { useState } from "react";
import { GAMES, useApp } from "../context";
import { PHRASE_SETS } from "../content/phrases";
import { SOUND_SETS } from "../content/sounds";
import { useT } from "../lib/i18n";
import type { SpecialGame } from "../lib/session";
import { TRAP_SETS, specialProgress, specialStars } from "../lib/special";
import { canListen, canSpeak } from "../lib/speech";
import { useProgress } from "../lib/store";
import { Icon, Sheet, Stars } from "./ui";

const ORDER: SpecialGame[] = ["sounds", "trap", "phrase"];

/** The three special trainings: sounds (minimal pairs), katakana traps and phrases. */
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
                </span>
              </div>
            </button>
          );
        })}
      </div>
      {open && <SetSheet game={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function SetSheet({ game, onClose }: { game: SpecialGame; onClose: () => void }) {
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
              "英語は「組み合わせ」で覚えるのが近道。give up（諦める）や make a mistake（間違える）など、よく使う形を練習しよう。",
              "English is easier in chunks. Practise common pairs like give up and make a mistake.",
            )}
          </p>
          <div className="mt-4 flex flex-col gap-2.5">
            {PHRASE_SETS.map((s) => (
              <button key={s.id} onClick={() => start(s.id)} className="press glass flex items-center gap-3 rounded-2xl p-3 text-left">
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-black ${s.kind === "phrasal" ? "bg-violet/20 text-violet" : "bg-pink/20 text-pink"}`}>
                  {s.kind === "phrasal" ? "↗" : "+"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold">{t(...s.name)}</div>
                  <div className="truncate text-xs text-mute">
                    {s.items
                      .slice(0, 4)
                      .map((x) => ("p" in x ? `${x.v} ${x.p}` : `${x.v} ${x.o}`))
                      .join(" · ")}
                  </div>
                </div>
                <Stars n={specialStars(p, "phrase", s.id)} className="text-sm" />
              </button>
            ))}
          </div>
        </>
      )}
    </Sheet>
  );
}

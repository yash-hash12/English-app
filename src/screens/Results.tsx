import { useEffect, useState } from "react";
import { GAMES, useApp, type GameResult } from "../context";
import { MINE, collocSet } from "../content/collocations";
import { phraseSet } from "../content/phrases";
import { soundSet } from "../content/sounds";
import { sfx } from "../lib/audio";
import { hasJapanese } from "../lib/dict";
import { haptic } from "../lib/haptics";
import { useT } from "../lib/i18n";
import { glow } from "../lib/memory";
import { REST_DAYS } from "../lib/srs";
import type { Session } from "../lib/session";
import { trapSet } from "../lib/special";
import { todayLog } from "../lib/stats";
import { MAIN_DECK, addWords, useProgress, wordKey } from "../lib/store";
import { restText } from "../lib/words";
import Confetti from "../components/Confetti";
import { Bar, Button, GlowDot, Icon, SpeakButton } from "../components/ui";
import type { GameRoute } from "./GameHost";

export default function Results({
  route,
  session,
  result,
  stars,
  xp,
  relit,
  onAgain,
  onDone,
  onNext,
}: {
  route: GameRoute;
  session: Session | null;
  result: GameResult;
  stars: number;
  xp: number;
  relit: Map<string, "lit" | "relit">;
  onAgain: () => void;
  onDone: () => void;
  onNext?: () => void;
}) {
  const { openWord, toast } = useApp();
  const t = useT();
  const p = useProgress();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!stars) {
      sfx.lose();
      return;
    }
    sfx.win();
    haptic.good();
    const ts = Array.from({ length: stars }, (_, i) => setTimeout(() => (setShown(i + 1), sfx.star(i)), 350 + i * 320));
    return () => ts.forEach(clearTimeout);
  }, [stars]);

  const game = route.game;
  const info = result.info ?? {};
  const entries = Object.entries(result.results).sort((a, b) => Number(a[1]) - Number(b[1]));
  const acc = result.total ? Math.round((result.correct / result.total) * 100) : 0;
  const heading = stars === 3 ? t("パーフェクト！", "Perfect!") : stars === 2 ? t("すごい！", "Great job!") : stars === 1 ? t("いいね！", "Nice work") : t("もう一回！", "One more try!");
  const today = todayLog(p);
  const goal = p.settings.dailyGoal;
  const canAdd = (k: string) => !!info[k]?.add && !p.words[wordKey(info[k].add!.text)];
  const missedToAdd = entries.filter(([k, ok]) => !ok && canAdd(k)).map(([k]) => k);
  const add = (keys: string[]) => {
    const n = addWords(keys.map((k) => ({ ...info[k].add!, deck: MAIN_DECK })));
    if (n) toast(n === 1 ? t(`「${info[keys[0]].text}」を追加しました`, `Added "${info[keys[0]].text}"`) : t(`${n}語を追加しました`, `Added ${n} words`));
  };

  let sub = session?.title ?? "";
  if (route.name === "special") {
    const [base, mode] = route.set.split(":");
    if (game === "sounds") sub = `${t(...(soundSet(base)?.name ?? ["", ""]))} · ${mode === "say" ? t("言ってみる", "Say it") : t("聞き分け", "Listen")}`;
    if (game === "trap") sub = `${t("セット", "Set")} ${trapSet(base)?.n ?? ""}`;
    if (game === "phrase") sub = t(...(phraseSet(base)?.name ?? ["", ""]));
    if (game === "colloc") sub = base === MINE ? t("自分の単語から", "From my words") : t(...(collocSet(base)?.name ?? ["", ""]));
  }

  return (
    <div className="relative flex h-full flex-col">
      {stars >= 2 && <Confetti />}
      <div className="no-scrollbar safe-top flex-1 overflow-y-auto px-5 pt-10 pb-4">
        <div className="text-center">
          <div className="text-xs font-black tracking-[0.2em] text-mute uppercase">
            {t(...GAMES[game].name)}
            {sub && ` · ${sub}`}
          </div>
          <h1 className="anim-pop mt-2 text-4xl font-black">{heading}</h1>
          <div className="mt-4 flex justify-center gap-3 text-6xl" aria-label={`${stars} / 3`}>
            {[0, 1, 2].map((i) => (
              <span key={i} className={i < shown ? "anim-pop text-amber drop-shadow-[0_0_16px_rgba(255,200,87,0.7)]" : "text-white/10"}>
                ★
              </span>
            ))}
          </div>
          {session?.practice && (
            <p className="mx-auto mt-3 max-w-xs text-xs leading-relaxed text-mute">
              {t("練習ラウンド：お休み中の単語は、正解してもメーターは変わりません。", "Practice round: right answers leave resting words' meters as they are.")}
            </p>
          )}
          {!stars && (
            <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-mute">
              {t("間違えた単語は下で確認できます。間違えるほど覚えやすくなります！", "Check the ones you missed below. Every mistake makes the next try easier!")}
            </p>
          )}
        </div>

        <div className="mt-6 grid grid-cols-3 gap-2 text-center">
          {(
            [
              [result.score.toLocaleString(), t("スコア", "score")],
              [`${acc}%`, t("正解率", "accuracy")],
              [`+${xp}`, "XP"],
            ] as const
          ).map(([v, l]) => (
            <div key={l} className="glass rounded-2xl py-3">
              <div className="text-xl font-black tabular-nums">{v}</div>
              <div className="text-[11px] font-bold text-mute">{l}</div>
            </div>
          ))}
        </div>

        <div className="glass mt-3 rounded-2xl px-4 py-3">
          <div className="mb-2 flex items-center justify-between text-sm font-bold">
            <span>{today.a >= goal ? t("今日の目標達成！🎉", "Daily goal done! 🎉") : t("今日の目標", "Today's goal")}</span>
            <span className="text-mute tabular-nums">
              {Math.min(today.a, goal)}/{goal}
            </span>
          </div>
          <Bar value={today.a / goal} color={today.a >= goal ? "bg-mint" : "grad-fire"} />
        </div>

        {entries.length > 0 && (
          <div className="mt-6">
            <div className="mb-2 flex items-end justify-between gap-2 px-1">
              <span className="text-[13px] font-extrabold tracking-[0.12em] text-mute uppercase">{t("今回の単語", "This round")}</span>
              {missedToAdd.length > 1 && (
                <button onClick={() => add(missedToAdd)} className="text-xs font-black text-fire">
                  + {t(`間違えた${missedToAdd.length}語を追加`, `Add ${missedToAdd.length} missed`)}
                </button>
              )}
            </div>
            <div className="stagger flex flex-col gap-2">
              {entries.map(([k, ok]) => {
                const inf = info[k];
                const mine = p.words[k];
                const text = inf?.text ?? mine?.text ?? k;
                const say = inf?.say ?? (hasJapanese(text) ? "" : text);
                return (
                  <div key={k} className={`flex items-center gap-2 rounded-2xl py-2 pr-2 pl-3 ${ok ? "glass" : "bg-rose/10 ring-1 ring-rose/25"}`}>
                    <span className={`w-5 shrink-0 text-center text-lg font-black ${ok ? "text-mint" : "text-rose"}`} aria-label={ok ? t("正解", "right") : t("不正解", "missed")}>
                      {ok ? "✓" : "✗"}
                    </span>
                    <button onClick={() => mine && openWord(k)} className="min-w-0 flex-1 text-left" disabled={!mine}>
                      <span className="block truncate font-extrabold">{text}</span>
                      <span className="jp block truncate text-xs text-mute">{inf?.ja ?? mine?.ja}</span>
                    </button>
                    {relit.has(k) && mine && (p.srs[k]?.box ?? 0) > 0 && (
                      <span className="shrink-0 rounded-full bg-fire/15 px-2 py-0.5 text-[11px] font-black text-fire">
                        ✨ {t(`${restText(REST_DAYS[p.srs[k].box], t)}お休み`, `rests ${restText(REST_DAYS[p.srs[k].box], t)}`)}
                      </span>
                    )}
                    {say && <SpeakButton text={say} className="h-9 w-9" />}
                    {mine ? (
                      <GlowDot glow={glow(p.srs[k])} className="mx-2" />
                    ) : canAdd(k) ? (
                      <button aria-label={t(`「${text}」を追加`, `Add "${text}"`)} onClick={() => add([k])} className="press flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-fire/15 text-fire">
                        {Icon.plus}
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      <div className="safe-bottom flex flex-col gap-2 px-5 pt-2 pb-5">
        {onNext && (
          <Button className="w-full" onClick={onNext}>
            {t("次のセットへ", "Next set")} →
          </Button>
        )}
        <div className="flex gap-2">
          <Button variant="ghost" className="flex-1" onClick={onDone}>
            {t("終わる", "Done")}
          </Button>
          <Button variant={onNext ? "ghost" : "primary"} className="flex-[2]" onClick={onAgain}>
            {t("もう一回", "Play again")}
          </Button>
        </div>
      </div>
    </div>
  );
}

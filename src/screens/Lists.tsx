import { useEffect, useState } from "react";
import { DECK_GAMES, useApp } from "../context";
import type { Entry } from "../lib/dict";
import { useT } from "../lib/i18n";
import { loadLists, loadStage, type Stage } from "../lib/lists";
import { glow } from "../lib/memory";
import { levelSession, type Level } from "../lib/session";
import { canSpeak } from "../lib/speech";
import { addWords, getProgress, useProgress, type Progress } from "../lib/store";
import { wordFromEntry } from "../lib/words";
import { GameCard } from "../components/GamePicker";
import SpecialSets from "../components/SpecialSets";
import { Bar, Button, GlowDot, Icon, Section, Sheet, SpeakButton, Stars } from "../components/ui";

const ABOUT: Record<string, [string, string]> = {
  s1: ["いちばんよく使う単語。ここからスタート！", "The most used words. Start here!"],
  s2: ["よく使う単語の続き", "More very common words"],
  s3: ["会話やニュースでよく見る単語", "Words you meet in talk and news"],
  s4: ["会話やニュースでよく見る単語（続き）", "More words from talk and news"],
  s5: ["もう一歩上の単語", "One step further"],
  toeic: ["TOEIC によく出るビジネスの単語", "Business words common in the TOEIC"],
};

export const levelStars = (p: Progress, lv: Level) => Math.max(0, ...DECK_GAMES.map((g) => p.stars[`${lv.id}:${g}`] ?? 0));

export default function Lists() {
  const t = useT();
  const [stages, setStages] = useState<Stage[] | null>(null);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState<string | null>("s1");
  const [level, setLevel] = useState<{ stage: Stage; lv: Level } | null>(null);

  const load = () => {
    setError(false);
    loadLists().then(setStages, () => setError(true));
  };
  useEffect(load, []);

  return (
    <div className="no-scrollbar h-full overflow-y-auto px-5 pb-36">
      <header className="safe-top pt-5">
        <h1 className="text-3xl font-black tracking-tight">{t("リスト", "Lists")}</h1>
        <div className="text-sm font-bold text-mute">{t("覚えていない単語でも、すぐ遊べます", "Play any level, even with words you don't know yet")}</div>
      </header>

      <Section title={t("特別トレーニング", "Special training")}>
        <SpecialSets layout="stack" />
      </Section>

      <Section title={t("基本の単語（NGSL）", "Core words (NGSL)")}>
        {error && (
          <div className="glass rounded-2xl p-4 text-center text-sm text-mute">
            {t("リストを読み込めませんでした。", "Couldn't load the lists.")}{" "}
            <button onClick={load} className="font-bold text-fire underline">
              {t("もう一度", "Retry")}
            </button>
          </div>
        )}
        {!stages && !error && <div className="py-8 text-center text-mute">…</div>}
        <div className="flex flex-col gap-3">
          {stages?.map((s) => (
            <StageCard key={s.id} stage={s} open={open === s.id} onToggle={() => setOpen(open === s.id ? null : s.id)} onLevel={(lv) => setLevel({ stage: s, lv })} />
          ))}
        </div>
        <p className="mt-4 px-1 text-[11px] leading-relaxed text-dim">
          {t("NGSL（New General Service List）は、英語でよく使われる約2800語のリストです。", "The NGSL (New General Service List) is a list of about 2,800 of the most useful English words.")}
        </p>
      </Section>

      {level && <LevelSheet stage={level.stage} lv={level.lv} onClose={() => setLevel(null)} />}
    </div>
  );
}

function StageCard({ stage, open, onToggle, onLevel }: { stage: Stage; open: boolean; onToggle: () => void; onLevel: (lv: Level) => void }) {
  const t = useT();
  const p = useProgress();
  const have = stage.words.filter((w) => p.words[w]).length;
  const stars = stage.levels.reduce((n, lv) => n + levelStars(p, lv), 0);
  const toeic = stage.id === "toeic";
  return (
    <div className={`glass overflow-hidden rounded-[24px] ${toeic ? "ring-1 ring-sky/25" : ""}`}>
      <button onClick={onToggle} className="flex w-full items-center gap-3 p-4 text-left">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-lg font-black ${toeic ? "bg-sky/15 text-sky" : "bg-fire/15 text-fire"}`}>{toeic ? "T" : stage.id.slice(1)}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-black">{t(...stage.name)}</span>
          <span className="block truncate text-xs text-mute">{t(...(ABOUT[stage.id] ?? ["", ""]))}</span>
          <span className="mt-1.5 flex items-center gap-2">
            <Bar value={have / stage.words.length} className="h-1.5 flex-1" />
            <span className="text-[11px] font-bold text-mute tabular-nums">
              {have}/{stage.words.length}
            </span>
          </span>
        </span>
        <span className="flex flex-col items-end gap-1">
          <span className="text-xs font-black text-amber">★ {stars}</span>
          <span className={`text-mute transition ${open ? "rotate-90" : ""}`}>{Icon.chevron}</span>
        </span>
      </button>
      {open && (
        <div className="anim-up grid grid-cols-4 gap-2 px-4 pb-4">
          {stage.levels.map((lv) => {
            const st = levelStars(p, lv);
            const got = lv.words.filter((w) => p.words[w]).length;
            return (
              <button key={lv.id} onClick={() => onLevel(lv)} className={`press flex flex-col items-center rounded-2xl py-2.5 ${st ? "bg-white/8" : "bg-white/4"}`}>
                <span className="text-[10px] font-bold text-mute">Lv</span>
                <span className="text-lg leading-tight font-black">{lv.n}</span>
                <Stars n={st} className="text-[11px]" />
                {got > 0 && <span className="mt-0.5 h-1 w-8 overflow-hidden rounded-full bg-white/10"><span className="block h-full bg-mint" style={{ width: `${(got / lv.words.length) * 100}%` }} /></span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function LevelSheet({ stage, lv, onClose }: { stage: Stage; lv: Level; onClose: () => void }) {
  const { idx, go, openWord, toast } = useApp();
  const t = useT();
  const p = useProgress();
  const [entries, setEntries] = useState<Record<string, Entry> | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    loadStage(stage.id).then(setEntries, () => setError(true));
  }, [stage.id]);

  const title = `${t(...stage.name)} · ${t("レベル", "Level")} ${lv.n}`;
  const words = lv.words.filter((w) => entries?.[w]);
  const missing = words.filter((w) => !p.words[w]);
  const now = Date.now();
  const addAll = () => {
    if (!entries) return;
    const n = addWords(missing.map((w) => wordFromEntry(entries[w], { source: "list" })));
    toast(t(`${n}語を単語帳に追加しました`, `Added ${n} words`));
  };

  return (
    <Sheet onClose={onClose} tall label={title}>
      <h2 className="text-2xl font-black">{title}</h2>
      <p className="mt-0.5 text-sm text-mute">{t(`${lv.words.length}語 · 遊んで覚えよう`, `${lv.words.length} words · play to learn them`)}</p>

      {error && <p className="mt-6 text-center text-sm text-mute">{t("読み込めませんでした。", "Couldn't load.")}</p>}
      {entries && (
        <>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {DECK_GAMES.map((g) => (
              <GameCard
                key={g}
                id={g}
                small
                disabled={g === "listen" && !canSpeak()}
                stars={<Stars n={p.stars[`${lv.id}:${g}`] ?? 0} className="text-sm" />}
                onClick={() => {
                  onClose();
                  go({ name: "game", game: g, makeSession: () => levelSession(idx, lv, entries, getProgress(), title) });
                }}
              />
            ))}
          </div>

          <div className="mt-6 mb-2 flex items-center justify-between px-1">
            <span className="text-[13px] font-extrabold tracking-[0.12em] text-mute uppercase">{t("このレベルの単語", "Words in this level")}</span>
            {missing.length > 0 && (
              <button onClick={addAll} className="text-xs font-black text-fire">
                + {t(`全部追加（${missing.length}）`, `Add all (${missing.length})`)}
              </button>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            {words.map((w) => {
              const e = entries[w];
              const have = !!p.words[w];
              return (
                <div key={w} className="glass flex items-center gap-3 rounded-2xl py-2 pr-2 pl-4">
                  {have && <GlowDot glow={glow(p.srs[w], now)} />}
                  <button onClick={() => have && openWord(w)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate font-extrabold">{e.w}</span>
                    <span className="jp block truncate text-[13px] text-mute">{e.j.slice(0, 2).join("、")}</span>
                  </button>
                  <SpeakButton text={e.w} className="h-9 w-9" />
                  {have ? (
                    <span className="flex h-9 w-9 items-center justify-center text-mint">{Icon.check}</span>
                  ) : (
                    <button
                      aria-label={t("追加", "Add")}
                      onClick={() => {
                        addWords([wordFromEntry(e, { source: "list" })]);
                        toast(t(`「${e.w}」を追加しました`, `Added "${e.w}"`));
                      }}
                      className="press flex h-9 w-9 items-center justify-center rounded-full bg-fire/15 text-fire"
                    >
                      {Icon.plus}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <Button variant="ghost" className="mt-6 w-full" onClick={onClose}>
            {t("閉じる", "Close")}
          </Button>
        </>
      )}
    </Sheet>
  );
}

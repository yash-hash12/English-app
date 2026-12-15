import { useEffect, useMemo, useState } from "react";
import { DECK_GAMES, useApp } from "../context";
import type { Entry } from "../lib/dict";
import { useT } from "../lib/i18n";
import { loadLists, loadStage, wordOfTheDay } from "../lib/lists";
import { counts, glow, memoryHealth, needsPractice, nextBack, useItCandidates } from "../lib/memory";
import { isStandalone } from "../lib/pwa";
import { pick } from "../lib/random";
import { MIN_WORDS, mySession, type DeckGame } from "../lib/session";
import { canSpeak } from "../lib/speech";
import { todayLog } from "../lib/stats";
import { addWords, dayKey, getProgress, liveStreak, saveProblem, setFlags, useProgress, wordKey } from "../lib/store";
import { backWhen, wordFromEntry } from "../lib/words";
import { GameCard } from "../components/GamePicker";
import InstallGuide from "../components/InstallGuide";
import SpecialSets from "../components/SpecialSets";
import { Bar, Button, Fireflies, GlowDot, Icon, IconButton, Logo, Ring, Section, Sentence, SpeakButton } from "../components/ui";

const greeting = (): [string, string] => {
  const h = new Date().getHours();
  return h < 5 ? ["こんばんは", "Good evening"] : h < 11 ? ["おはよう", "Good morning"] : h < 18 ? ["こんにちは", "Hello"] : ["こんばんは", "Good evening"];
};

export default function Today() {
  const { idx, go, openWord, openUseIt, toast } = useApp();
  const t = useT();
  const p = useProgress();
  const lang = p.settings.lang;
  const [install, setInstall] = useState(false);
  const [wotd, setWotd] = useState<{ key: string; entry: Entry } | null>(null);
  const now = Date.now();
  const keys = Object.keys(p.words);
  const needs = useMemo(() => needsPractice(p, now), [p, now]);
  const c = counts(p, now);
  const health = memoryHealth(p, now);
  const streak = liveStreak(p, now);
  const today = todayLog(p, now);
  const goal = p.settings.dailyGoal;
  const canPlay = keys.length >= MIN_WORDS;
  const useIt = useItCandidates(p)[0];
  const back = needs.length ? null : nextBack(p, now);
  const day = dayKey(now);
  const [hello, helloEn] = greeting();

  // Word of the day: from the core lists, one Andy doesn't have yet (fixed for the day).
  useEffect(() => {
    let live = true;
    loadLists()
      .then((stages) => {
        const w = wordOfTheDay(stages, getProgress(), day);
        if (!w) return null;
        return loadStage(w.stage).then((entries) => entries[w.word] && live && setWotd({ key: w.word, entry: entries[w.word] }));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [day]);

  const withExamples = keys.filter((k) => p.words[k].ex?.length || p.words[k].found || p.words[k].mine?.length).length;
  const playable = DECK_GAMES.filter((g) => (g !== "listen" || canSpeak()) && (g !== "gap" || withExamples >= MIN_WORDS));
  const play = (game: DeckGame) => go({ name: "game", game, makeSession: () => mySession(idx, getProgress(), { title: t("自分の単語", "My words") }) });
  const backupDue = keys.length >= 15 && now - p.lastBackup > 14 * 86_400_000;
  const wotdHave = wotd ? !!p.words[wordKey(wotd.entry.w)] : false;

  return (
    <div className="no-scrollbar relative h-full overflow-y-auto px-5 pb-36">
      <Fireflies n={7} className="h-[340px]" />
      <header className="safe-top relative flex items-center justify-between gap-3 pt-5">
        <div className="min-w-0">
          <div className="text-sm font-bold text-mute">
            {t(hello, helloEn)}, <span className="text-white">Andy</span>
            {t("！", "!")}
          </div>
          <Logo className="mt-0.5 text-[clamp(26px,8.2vw,32px)]" />
        </div>
        <div className="flex items-center gap-1">
          <div className="glass flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-black" title={t("連続日数", "Day streak")}>
            <span className={streak ? "anim-flicker" : "grayscale"}>🔥</span> {streak}
          </div>
          <IconButton label={t("設定", "Settings")} onClick={() => go({ name: "settings" })}>
            {Icon.gear}
          </IconButton>
        </div>
      </header>

      {saveProblem() && (
        <button onClick={() => go({ name: "settings" })} role="alert" className="press anim-up mt-4 flex w-full items-center gap-3 rounded-2xl border border-rose/40 bg-rose/15 p-4 text-left">
          <span className="text-2xl">⚠️</span>
          <span className="flex-1 text-sm leading-snug">
            <b className="block">{t("保存できていません", "Changes aren't being saved")}</b>
            <span className="text-white/80">{t("スマホの空き容量が足りないかもしれません。アプリを閉じる前に、バックアップを取ってください。", "The phone may be out of space. Make a backup before you close the app.")}</span>
          </span>
          <span className="text-mute">{Icon.chevron}</span>
        </button>
      )}

      {!isStandalone() && !p.installDismissed && (
        <div className="glass anim-up relative mt-4 flex items-center gap-3 rounded-2xl py-2.5 pr-2 pl-4">
          <span className="text-xl">📲</span>
          <button onClick={() => setInstall(true)} className="min-w-0 flex-1 text-left text-sm leading-snug font-bold">
            {t("ホーム画面に追加すると、アプリになります", "Add to your home screen to use it as an app")}
            <span className="block text-xs font-bold text-fire">{t("やり方を見る →", "Show me how →")}</span>
          </button>
          <IconButton label={t("閉じる", "Dismiss")} onClick={() => setFlags({ installDismissed: true })} className="h-9 w-9 [&_svg]:h-5 [&_svg]:w-5">
            {Icon.close}
          </IconButton>
        </div>
      )}

      {/* Hero */}
      {keys.length === 0 ? (
        <div className="glass anim-up relative mt-5 overflow-hidden rounded-[30px] p-6 text-center">
          <div className="pointer-events-none absolute -top-12 -right-10 h-48 w-48 rounded-full bg-fire/20 blur-3xl" />
          <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
            <div className="absolute inset-2 rounded-full bg-fire/40 blur-2xl" />
            <span className="anim-float relative text-6xl">✨</span>
          </div>
          <h2 className="mt-3 text-2xl font-black">{lang === "ja" ? (
            <>
              <span className="inline-block">見つけた単語を、</span>
              <span className="inline-block">忘れない。</span>
            </>
          ) : (
            "Keep every word you find."
          )}</h2>
          <p className="mx-auto mt-2 max-w-xs text-[15px] leading-relaxed text-mute">
            {t(
              "アニメ、ゲーム、授業…で見つけた英単語を入れよう。ゲームで遊ぶうちに、しっかり覚えられます。",
              "Add English words you find in anime, games or class. Playing with them makes them stick.",
            )}
          </p>
          <Button className="mt-6 w-full text-lg" onClick={() => go({ name: "add" })}>
            <span className="inline-flex items-center gap-2">
              {Icon.plus} {t("単語を追加する", "Add a word")}
            </span>
          </Button>
          <button onClick={() => go({ name: "tab", tab: "lists" })} className="mt-3 w-full text-center text-sm font-bold text-mute">
            {t("まずは基本の単語リストで遊んでみる →", "or try a built-in word list first →")}
          </button>
        </div>
      ) : (
        <div className="glass anim-up relative mt-5 overflow-hidden rounded-[30px] p-5">
          <div className="pointer-events-none absolute -top-16 -left-10 h-48 w-48 rounded-full bg-mint/15 blur-3xl" />
          <div className="relative flex items-center gap-5">
            <Ring value={health}>
              <div className="text-3xl font-black">
                {Math.round(health * 100)}
                <span className="text-base">%</span>
              </div>
              <div className="-mt-0.5 text-[10px] font-extrabold tracking-[0.18em] text-mute uppercase">{t("記憶", "memory")}</div>
            </Ring>
            <div className="flex flex-1 flex-col gap-2 text-sm">
              <Stat dot="bg-fire shadow-[0_0_10px_#d7f75b]" label={t("お休み中", "Resting")} n={c.glowing} />
              <Stat dot="bg-amber/70 shadow-[0_0_8px_#ffc857]" label={t("復習", "To check")} n={c.fading} />
              <Stat dot="bg-white/25" label={t("新しい", "New")} n={c.new} />
            </div>
          </div>
          {canPlay && needs.length > 0 ? (
            <Button className="relative mt-5 w-full text-lg" onClick={() => play(pick(playable))}>
              <span className="inline-flex items-center gap-2">
                {Icon.play}
                {t(`${Math.min(needs.length, 10)}語を光らせる`, `Light up ${Math.min(needs.length, 10)} words`)}
              </span>
            </Button>
          ) : canPlay ? (
            <div className="relative mt-5">
              <div className="rounded-2xl bg-mint/10 px-4 py-3 ring-1 ring-mint/25">
                <div className="font-extrabold text-mint">✓ {t("今は練習する単語がありません", "Nothing to practise right now")}</div>
                <div className="mt-0.5 text-xs leading-relaxed text-white/80">
                  {back
                    ? t(`次に戻ってくるのは「${p.words[back.key].text}」（${backWhen(back.due, now, t)}）`, `Next back: "${p.words[back.key].text}" (${backWhen(back.due, now, t)})`)
                    : t("新しい単語を追加すると、すぐ練習できます", "Add new words to practise them right away")}
                </div>
              </div>
              <Button variant="ghost" className="mt-3 w-full" onClick={() => play(pick(playable))}>
                <span className="inline-flex items-center gap-2">
                  {Icon.play} {t("お休み中の単語で練習する", "Practise resting words")}
                </span>
              </Button>
            </div>
          ) : (
            <Button className="relative mt-5 w-full" onClick={() => go({ name: "add" })}>
              {t(`あと${MIN_WORDS - keys.length}語追加すると遊べます`, `Add ${MIN_WORDS - keys.length} more to start playing`)}
            </Button>
          )}
          <div className="relative mt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
              <span className="text-mute">{t("今日の目標", "Today's goal")}</span>
              <span className={today.a >= goal ? "text-fire" : "text-white/85"}>
                {today.a >= goal ? t("達成！🎉", "Done! 🎉") : `${today.a} / ${goal} ${t("問", "answers")}`}
              </span>
            </div>
            <Bar value={today.a / goal} />
          </div>
        </div>
      )}

      {/* Use it! */}
      {useIt && (
        <button onClick={() => openUseIt(useIt)} className="press anim-up mt-4 flex w-full items-center gap-4 rounded-[24px] bg-gradient-to-br from-fire/20 to-mint/10 p-4 text-left ring-1 ring-fire/25">
          <span className="grad-fire flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-ink">{Icon.pen}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-black tracking-[0.2em] text-fire uppercase">Use it!</span>
            <span className="block leading-snug font-extrabold">{t(`「${p.words[useIt].text}」で文を作ってみよう`, `Make a sentence with "${p.words[useIt].text}"`)}</span>
            <span className="block text-xs text-mute">{t("自分で使うと、いちばん忘れにくくなります", "Using a word yourself is the best way to keep it")}</span>
          </span>
          <span className="text-mute">{Icon.chevron}</span>
        </button>
      )}

      {/* Word of the day */}
      {wotd && (
        <Section title={t("今日の単語", "Word of the day")}>
          <div className="glass relative overflow-hidden rounded-[24px] p-4">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-[28px] leading-tight font-black">{wotd.entry.w}</div>
                {p.settings.showIpa && wotd.entry.i && <div className="ipa text-sm text-mute">/{wotd.entry.i}/</div>}
              </div>
              <SpeakButton text={wotd.entry.w} className="h-11 w-11" />
            </div>
            <div className="jp mt-2 text-lg font-bold">{wotd.entry.j.slice(0, 3).join("、")}</div>
            {wotd.entry.d && <div className="mt-0.5 text-sm text-mute">{wotd.entry.d}</div>}
            {wotd.entry.x?.[0] && (
              <div className="mt-3 rounded-2xl bg-white/5 px-3.5 py-2.5">
                <Sentence text={wotd.entry.x[0][0]} className="block text-[15px] leading-relaxed" />
                <div className="jp mt-0.5 text-[13px] text-mute">{wotd.entry.x[0][1]}</div>
              </div>
            )}
            <button
              disabled={wotdHave}
              onClick={() => {
                addWords([wordFromEntry(wotd.entry, { source: "list" })]);
                toast(t(`「${wotd.entry.w}」を単語帳に追加しました`, `Added "${wotd.entry.w}"`));
              }}
              className="press mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-fire/15 py-3 text-sm font-black text-fire disabled:bg-white/5 disabled:text-mute"
            >
              {wotdHave ? `✓ ${t("単語帳に入っています", "In your words")}` : <>{Icon.plus} {t("単語帳に追加", "Add to my words")}</>}
            </button>
          </div>
        </Section>
      )}

      {/* Fading words */}
      {needs.length > 0 && (
        <Section
          title={c.fading ? t("復習する単語", "Words to check") : t("まだ練習していない単語", "New words")}
          right={
            <button onClick={() => go({ name: "tab", tab: "words" })} className="text-xs font-bold text-mute">
              {t("すべて見る →", "See all →")}
            </button>
          }
        >
          <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
            {needs.slice(0, 16).map((k) => (
              <button key={k} onClick={() => openWord(k)} className="press glass flex shrink-0 items-center gap-2 rounded-full py-2 pr-3.5 pl-3">
                <GlowDot glow={glow(p.srs[k], now)} />
                <span className="font-bold">{p.words[k].text}</span>
              </button>
            ))}
          </div>
        </Section>
      )}

      {/* Games */}
      <Section
        title={t("自分の単語で遊ぶ", "Play with my words")}
        right={
          <button onClick={() => go({ name: "add" })} className="flex items-center gap-1 text-xs font-bold text-fire [&_svg]:h-4 [&_svg]:w-4">
            {Icon.plus} {t("単語を追加", "Add words")}
          </button>
        }
      >
        <div className="stagger grid grid-cols-2 gap-3">
          {DECK_GAMES.map((g) => (
            <GameCard key={g} id={g} disabled={!canPlay || !playable.includes(g)} onClick={() => play(g)} />
          ))}
        </div>
        {!canPlay && <p className="mt-3 text-center text-xs text-mute">{t(`${MIN_WORDS}語以上でゲームが遊べます。リストのレベルならすぐ遊べます。`, `Add ${MIN_WORDS}+ words to unlock, or play any level in Lists.`)}</p>}
        {canPlay && (
          <p className="mt-3 text-center text-xs leading-relaxed text-mute">
            {needs.length
              ? t("復習する単語と新しい単語だけが出てきます。お休み中の単語は出てきません。", "Only words to check and new words come up. Resting words stay out.")
              : t("今はお休み中の単語で練習します。正解してもメーターは変わらず、間違えた単語だけがまた出てくるようになります。", "For now you practise resting words. Right answers leave their meters as they are; a missed word comes back.")}
          </p>
        )}
      </Section>

      <Section title={t("特別トレーニング", "Special training")}>
        <SpecialSets />
      </Section>

      {backupDue && (
        <button onClick={() => go({ name: "settings" })} className="press glass mt-6 flex w-full items-center gap-3 rounded-2xl p-4 text-left">
          <span className="text-2xl">💾</span>
          <span className="flex-1 text-sm leading-snug">
            <b className="block">{t("バックアップしよう", "Time for a backup")}</b>
            <span className="text-mute">{t(`${keys.length}語がこのスマホだけに入っています。`, `Your ${keys.length} words live only on this phone.`)}</span>
          </span>
          <span className="text-mute">{Icon.chevron}</span>
        </button>
      )}

      {install && <InstallGuide onClose={() => setInstall(false)} />}
    </div>
  );
}

function Stat({ dot, label, n }: { dot: string; label: string; n: number }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
      <span className="flex-1 font-bold text-white/85">{label}</span>
      <span className="text-lg font-black tabular-nums">{n}</span>
    </div>
  );
}

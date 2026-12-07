import { useEffect, useRef, useState } from "react";
import { useApp } from "../context";
import { hasJapanese } from "../lib/dict";
import { useT } from "../lib/i18n";
import { sfx } from "../lib/audio";
import { haptic } from "../lib/haptics";
import { speak } from "../lib/speech";
import { addMySentence, useProgress } from "../lib/store";
import { TOKEN, markWord } from "../lib/text";
import Confetti from "./Confetti";
import { Button, Icon, Sentence, Sheet, SpeakButton } from "./ui";
import { INPUT } from "./WordSheet";

const IDEAS: [string, string][] = [
  ["自分のこと", "about you"],
  ["今日あったこと", "about today"],
  ["好きなもの", "something you like"],
  ["友達や家族", "a friend or family"],
  ["アニメやゲーム", "an anime or game"],
];

/**
 * "Use it!": Andy writes his own sentence with a word. Making a sentence yourself is one of the
 * strongest ways to remember a word. The sentence is saved and comes back in the games.
 */
export default function UseItSheet({ k, onClose }: { k: string; onClose: () => void }) {
  const { idx, toast } = useApp();
  const t = useT();
  const p = useProgress();
  const w = p.words[k];
  const [text, setText] = useState("");
  const [saved, setSaved] = useState(false);
  const closeTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(closeTimer.current), []); // closed early: don't close a later sheet
  if (!w) return null;

  const s = text.trim().replace(/\s+/g, " ");
  const words = s.match(TOKEN)?.length ?? 0;
  const marked = s ? markWord(s, w.text, idx) : null;
  const japanese = hasJapanese(s);
  const ok = !!marked && words >= 3 && !japanese;
  const capital = /^[A-Z"“'‘(]/.test(s);
  const end = /[.!?…"”')]$/.test(s);
  const example = w.ex?.[0];
  const idea = IDEAS[(w.text.length + (w.mine?.length ?? 0)) % IDEAS.length];

  const save = () => {
    const fixed = (capital ? s : s[0].toUpperCase() + s.slice(1)) + (end ? "" : ".");
    addMySentence(k, fixed);
    sfx.win();
    haptic.good();
    setSaved(true);
    toast(t("+25 XP ・ この単語がもっと光りました ✨", "+25 XP · this word glows brighter ✨"));
    closeTimer.current = window.setTimeout(onClose, 1400);
  };

  return (
    <Sheet onClose={onClose} label="Use it!">
      {saved && <Confetti />}
      <div className="text-center">
        <div className="text-xs font-black tracking-[0.25em] text-fire uppercase">Use it!</div>
        <div className="mt-1 flex items-center justify-center gap-2">
          <h2 className="text-3xl font-black">{w.text}</h2>
          <SpeakButton text={w.text} className="h-9 w-9" />
        </div>
        <div className="jp mt-0.5 text-mute">{w.ja}</div>
      </div>

      <p className="mt-4 text-center text-sm leading-relaxed text-white/85">
        {t(`「${w.text}」を使って、英語の文を書いてみよう。`, `Write an English sentence using "${w.text}".`)}
        <br />
        <span className="text-mute">{t(`ヒント：${idea[0]}について`, `Idea: something ${idea[1]}`)}</span>
      </p>

      {example && (
        <div className="mt-3 rounded-2xl bg-white/5 px-4 py-2.5 text-sm">
          <span className="mr-1 text-[11px] font-black text-mute uppercase">{t("例", "e.g.")}</span>
          <Sentence text={example[0]} />
        </div>
      )}

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        autoFocus
        autoCapitalize="sentences"
        autoCorrect="on"
        spellCheck
        enterKeyHint="done"
        placeholder={t("ここに英語で書く…", "Write here in English…")}
        className={`${INPUT} mt-4 resize-none text-lg leading-snug`}
        aria-label={t("自分の文", "My sentence")}
      />

      <ul className="mt-3 flex flex-col gap-1 px-1 text-sm">
        <Check ok={!!marked} label={t(`「${w.text}」が入っている（形が変わってもOK）`, `Uses "${w.text}" (any form is fine)`)} />
        <Check ok={words >= 3} label={t("3語以上", "At least 3 words")} />
        {japanese && <li className="font-bold text-rose">{t("英語で書いてね", "Write it in English")}</li>}
        {s && ok && (!capital || !end) && <li className="text-xs text-mute">{t("大文字で始めて「.」で終わると、もっと英語らしくなります（保存するとき直します）", "Tip: start with a capital and end with a period (fixed when you save)")}</li>}
      </ul>

      {marked && (
        <div className="mt-3 flex items-center gap-2 rounded-2xl bg-fire/8 px-4 py-3 ring-1 ring-fire/20">
          <Sentence text={marked} className="flex-1 text-[15px]" />
          <button aria-label={t("読み上げ", "Listen")} onClick={() => speak(s, true)} className="press flex h-9 w-9 items-center justify-center rounded-full bg-white/8">
            {Icon.speaker}
          </button>
        </div>
      )}

      <Button className="mt-5 w-full" disabled={!ok || saved} onClick={save}>
        {saved ? "✓" : t("保存する（+25 XP）", "Save (+25 XP)")}
      </Button>
    </Sheet>
  );
}

function Check({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className={`flex items-center gap-2 ${ok ? "text-mint" : "text-mute"}`}>
      <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-black ${ok ? "bg-mint text-ink" : "bg-white/10"}`}>{ok ? "✓" : ""}</span>
      {label}
    </li>
  );
}

import { useMemo, useState } from "react";
import { useApp } from "../context";
import type { Colloc } from "../content/collocations";
import { toMarked } from "../content/phrases";
import { collocsFor } from "../lib/colloc";
import { useT } from "../lib/i18n";
import { addWords, useProgress, wordKey } from "../lib/store";
import { Icon, Sentence, SpeakButton } from "./ui";

/** "Goes with": the collocations that use a word (rain → heavy rain), each one tap away from Andy's words. */
export default function CollocList({ word, deck, limit = 4 }: { word: string; deck: string; limit?: number }) {
  const { idx, toast, openWord } = useApp();
  const t = useT();
  const p = useProgress();
  const list = useMemo(() => collocsFor(word, idx), [word, idx]);
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, limit);
  const add = (c: Colloc) => {
    if (addWords([{ text: c.c, ja: c.ja, ex: [[toMarked(c.x[0]), c.x[1]]], source: "list", deck }])) toast(t(`「${c.c}」を追加しました`, `Added "${c.c}"`));
  };

  return (
    <div className="mt-5" role="group" aria-label={t("よく一緒に使う言葉", "Goes with")}>
      <div className="mb-2 px-1 text-[13px] font-extrabold tracking-[0.12em] text-mute uppercase">{t("よく一緒に使う言葉", "Goes with")}</div>
      <div className="glass divide-y divide-line overflow-hidden rounded-2xl">
        {shown.map((c) => {
          const k = wordKey(c.c);
          const isOpen = open === c.c;
          return (
            <div key={c.c} className="px-4 py-2">
              <div className="flex items-center gap-2">
                <button onClick={() => setOpen(isOpen ? null : c.c)} aria-expanded={isOpen} className="min-w-0 flex-1 py-1 text-left">
                  <span className="block text-[15px] font-extrabold">{c.c}</span>
                  <span className="jp block truncate text-xs text-mute">{c.ja}</span>
                </button>
                <SpeakButton text={c.c} className="h-9 w-9" />
                {p.words[k] ? (
                  <button onClick={() => openWord(k)} aria-label={t(`「${c.c}」を開く（追加済み）`, `Open "${c.c}" (added)`)} className="press flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mint/12 text-sm font-black text-mint">
                    ✓
                  </button>
                ) : (
                  <button onClick={() => add(c)} aria-label={t(`「${c.c}」を追加`, `Add "${c.c}"`)} className="press flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-fire/15 text-fire [&_svg]:h-4 [&_svg]:w-4">
                    {Icon.plus}
                  </button>
                )}
              </div>
              {isOpen && (
                <div className="anim-up mt-1 mb-1.5 flex items-start gap-2 rounded-xl bg-white/5 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <Sentence text={toMarked(c.x[0])} className="block text-[14px] leading-relaxed" />
                    <div className="jp text-xs text-mute">{c.x[1]}</div>
                  </div>
                  <SpeakButton text={c.x[0]} label={t("文を聞く", "Hear the sentence")} className="h-8 w-8" />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {list.length > shown.length && (
        <button onClick={() => setAll(true)} className="press mt-1 w-full rounded-xl py-2.5 text-sm font-bold text-mute">
          {t(`もっと見る（${list.length - shown.length}）`, `Show more (${list.length - shown.length})`)}
        </button>
      )}
    </div>
  );
}

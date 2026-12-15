import { useEffect, useState } from "react";
import { useApp } from "../context";
import { getEntry, type Entry } from "../lib/dict";
import { useT } from "../lib/i18n";
import { glow, status } from "../lib/memory";
import type { SrsRecord } from "../lib/srs";
import { SOURCES, sourceOf } from "../lib/sources";
import { MAX_BOX, REST_DAYS, meter } from "../lib/srs";
import { getProgress, removeMySentence, removeWord, updateWord, useProgress } from "../lib/store";
import { markWord } from "../lib/text";
import { backText, deckName, refreshedExamples, restText } from "../lib/words";
import CollocList from "./CollocList";
import { Button, Chip, GlowDot, Icon, IconButton, Meter, Sentence, Sheet, SpeakButton, onEnter } from "./ui";

/** Everything about one of Andy's words: meaning, memory, where he found it, his sentences. */
export default function WordSheet({ k, onClose }: { k: string; onClose: () => void }) {
  const { idx, openUseIt, toast } = useApp();
  const t = useT();
  const p = useProgress();
  const w = p.words[k];
  const [entry, setEntry] = useState<Entry | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [more, setMore] = useState(false);

  useEffect(() => {
    let live = true;
    getEntry(k).then((e) => {
      if (!live) return;
      setEntry(e);
      const saved = getProgress().words[k];
      const ex = saved && refreshedExamples(saved, e);
      if (ex) updateWord(k, { ex });
    });
    return () => {
      live = false;
    };
  }, [k]);

  if (!w) return null;
  const now = Date.now();
  const rec = p.srs[k];
  const src = sourceOf(w.source);
  const found = w.found ? (markWord(w.found, w.text, idx) ?? w.found) : null;
  const ipa = w.ipa || entry?.i;
  const examples = w.ex?.length ? w.ex : (entry?.x ?? []);
  const myMeanings = w.ja.split("、").filter(Boolean);
  const senses = (entry?.s ?? []).filter((s) => !myMeanings.some((j) => s.startsWith(j)));

  if (editing) return <EditWord k={k} onDone={() => setEditing(false)} />;

  return (
    <Sheet onClose={onClose} tall label={w.text}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-[34px] leading-tight font-black break-words">{w.text}</h2>
          {p.settings.showIpa && ipa && <div className="ipa mt-0.5 text-[15px] text-mute">/{ipa}/</div>}
        </div>
        <div className="flex gap-1.5 pt-1">
          <SpeakButton text={w.text} className="h-11 w-11" />
          <SpeakButton text={w.text} slow className="h-11 w-11" label={`Play slowly ${w.text}`} />
        </div>
      </div>

      <div className="jp mt-3 text-xl leading-snug font-bold">{w.ja}</div>
      {w.en && <div className="mt-1 text-[15px] leading-snug text-mute">{w.en}</div>}

      {/* Memory meter */}
      <MemoryCard k={k} now={now} />

      {/* Where he found it */}
      {(src || w.sourceNote || found) && (
        <div className="mt-5">
          <Label>{t("見つけた場所", "Where I found it")}</Label>
          <div className="glass rounded-2xl px-4 py-3">
            {(src || w.sourceNote) && (
              <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                {src && (
                  <span className="rounded-full bg-white/8 px-2.5 py-1">
                    {src.emoji} {t(...src.name)}
                  </span>
                )}
                {w.sourceNote && <span className="text-white/85">{w.sourceNote}</span>}
              </div>
            )}
            {found && (
              <div className={`flex items-start gap-2 ${src || w.sourceNote ? "mt-2.5" : ""}`}>
                <Sentence text={found} className="flex-1 text-[15px] leading-relaxed" />
                <SpeakButton text={found} className="h-8 w-8" />
              </div>
            )}
          </div>
        </div>
      )}

      {w.note && (
        <div className="mt-5">
          <Label>{t("メモ", "Note")}</Label>
          <div className="glass rounded-2xl px-4 py-3 text-[15px] whitespace-pre-wrap">{w.note}</div>
        </div>
      )}

      {/* Use it! */}
      <div className="mt-5">
        <Label>{t("自分で作った文", "My sentences")}</Label>
        {(w.mine ?? []).map((s, i) => (
          <div key={i} className="mb-2 flex items-start gap-2 rounded-2xl bg-fire/8 px-4 py-3 ring-1 ring-fire/20">
            <Sentence text={markWord(s, w.text, idx) ?? s} className="flex-1 text-[15px] leading-relaxed" />
            <SpeakButton text={s} className="h-8 w-8" />
            <button aria-label={t("削除", "Delete")} onClick={() => removeMySentence(k, i)} className="press px-1 py-1.5 text-mute">
              {Icon.close}
            </button>
          </div>
        ))}
        <button onClick={() => openUseIt(k)} className="press flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-fire/40 py-3 text-sm font-extrabold text-fire">
          {Icon.pen} {t("この単語で文を書く（Use it!）", "Write a sentence with it (Use it!)")}
        </button>
      </div>

      {/* Dictionary examples */}
      {examples.length > 0 && (
        <div className="mt-5">
          <Label>{t("例文", "Examples")}</Label>
          <div className="flex flex-col gap-2">
            {examples.map(([en, ja], i) => (
              <div key={i} className="glass flex items-start gap-2 rounded-2xl px-4 py-3">
                <div className="min-w-0 flex-1">
                  <Sentence text={en} className="block text-[15px] leading-relaxed" />
                  {ja && <div className="jp mt-1 text-[13px] text-mute">{ja}</div>}
                </div>
                <SpeakButton text={en} className="h-8 w-8" />
              </div>
            ))}
          </div>
        </div>
      )}
      {!examples.length && entry?.e && (
        <div className="mt-5">
          <Label>{t("例文", "Example")}</Label>
          <div className="glass rounded-2xl px-4 py-3 text-[15px] italic">{entry.e}</div>
        </div>
      )}

      <CollocList word={w.text} deck={w.deck} />

      {senses.length > 0 && (
        <div className="mt-5">
          <button onClick={() => setMore(!more)} className="flex w-full items-center justify-between px-1 text-[13px] font-extrabold tracking-[0.12em] text-mute uppercase">
            {t("ほかの意味", "Other meanings")} <span className={`transition ${more ? "rotate-90" : ""}`}>{Icon.chevron}</span>
          </button>
          {more && (
            <ul className="jp anim-up mt-2 flex flex-col gap-1.5 text-sm text-white/85">
              {senses.map((s, i) => (
                <li key={i} className="rounded-xl bg-white/5 px-3 py-2">
                  {s}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Deck */}
      {p.decks.length > 1 && (
        <div className="mt-5">
          <Label>{t("デッキ", "Deck")}</Label>
          <div className="flex flex-wrap gap-2">
            {p.decks.map((d) => (
              <Chip key={d.id} on={w.deck === d.id} onClick={() => updateWord(k, { deck: d.id })}>
                {d.emoji} {deckName(d, t)}
              </Chip>
            ))}
          </div>
        </div>
      )}

      <div className="mt-7 flex gap-2">
        <Button variant="ghost" className="flex flex-1 items-center justify-center gap-2" onClick={() => setEditing(true)}>
          {Icon.pencil} {t("編集", "Edit")}
        </Button>
        {confirmDel ? (
          <Button
            variant="danger"
            className="flex-1"
            onClick={() => {
              removeWord(k);
              toast(t(`「${w.text}」を削除しました`, `Deleted "${w.text}"`));
              onClose();
            }}
          >
            {t("本当に削除", "Really delete")}
          </Button>
        ) : (
          <Button variant="danger" className="flex flex-1 items-center justify-center gap-2" onClick={() => setConfirmDel(true)}>
            {Icon.trash} {t("削除", "Delete")}
          </Button>
        )}
      </div>
      <div className="mt-3 text-center text-[11px] text-dim">
        {t("追加した日", "Added")} {new Date(w.added).toLocaleDateString(p.settings.lang === "ja" ? "ja-JP" : "en-US")}
        {rec ? ` · ✓${rec.right} ✗${rec.wrong}` : ""}
      </div>
    </Sheet>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <div className="mb-2 px-1 text-[13px] font-extrabold tracking-[0.12em] text-mute uppercase">{children}</div>;
}

function EditWord({ k, onDone }: { k: string; onDone: () => void }) {
  const t = useT();
  const p = useProgress();
  const w = p.words[k];
  const [ja, setJa] = useState(w.ja);
  const [en, setEn] = useState(w.en ?? "");
  const [note, setNote] = useState(w.note ?? "");
  const [source, setSource] = useState(w.source ?? "");
  const [sourceNote, setSourceNote] = useState(w.sourceNote ?? "");
  const [found, setFound] = useState(w.found ?? "");
  const save = () => {
    updateWord(k, { ja: ja.trim() || w.ja, en, note, source: source || undefined, sourceNote, found });
    onDone();
  };
  return (
    <Sheet onClose={save} tall label={t("編集", "Edit")}>
      <div className="flex items-center gap-2">
        <IconButton label={t("戻る", "Back")} onClick={save}>
          {Icon.back}
        </IconButton>
        <h2 className="flex-1 truncate text-2xl font-black">{w.text}</h2>
        <button onClick={save} className="press shrink-0 rounded-2xl bg-fire px-4 py-2.5 text-sm font-black text-ink">
          {t("保存", "Save")}
        </button>
      </div>
      <Field label={t("意味（日本語）", "Meaning (Japanese)")}>
        <input value={ja} onChange={(e) => setJa(e.target.value)} onKeyDown={onEnter(save)} enterKeyHint="done" className={INPUT} />
        <div className="mt-1 text-xs text-mute">{t("「、」で区切ると複数の意味を入れられます", "Separate several meanings with 、")}</div>
      </Field>
      <Field label={t("英語の説明", "English definition")}>
        <input value={en} onChange={(e) => setEn(e.target.value)} onKeyDown={onEnter(save)} enterKeyHint="done" className={INPUT} autoCapitalize="off" />
      </Field>
      <Field label={t("見つけた場所", "Where I found it")}>
        <div className="flex flex-wrap gap-2">
          {SOURCES.map((s) => (
            <Chip key={s.id} on={source === s.id} onClick={() => setSource(source === s.id ? "" : s.id)}>
              {s.emoji} {t(...s.name)}
            </Chip>
          ))}
        </div>
        <input value={sourceNote} onChange={(e) => setSourceNote(e.target.value)} onKeyDown={onEnter(save)} enterKeyHint="done" placeholder={t("例：ONE PIECE 12話", "e.g. ONE PIECE ep. 12")} className={`${INPUT} mt-2`} />
      </Field>
      <Field label={t("見つけた英文", "The sentence I found it in")}>
        <textarea value={found} onChange={(e) => setFound(e.target.value)} rows={2} className={`${INPUT} resize-none`} autoCapitalize="sentences" />
      </Field>
      <Field label={t("メモ", "Note")}>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={`${INPUT} resize-none`} placeholder={t("覚え方など", "A way to remember it")} />
      </Field>
      <Button className="mt-6 w-full" onClick={save}>
        {t("保存", "Save")}
      </Button>
    </Sheet>
  );
}

export const INPUT = "w-full rounded-2xl border border-line bg-white/5 px-4 py-3 text-base text-white placeholder:text-dim focus:border-fire/50 focus:outline-none";

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-4" role="group" aria-label={label}>
      <div className="mb-1.5 px-1 text-[13px] font-extrabold tracking-[0.1em] text-mute uppercase">{label}</div>
      {children}
    </div>
  );
}

/**
 * The word's meter: full after a right answer, then it rests out of the games until it drains
 * to the line. Below it, the rests it has earned so far: 3 days, 2 weeks, 1 month…
 */
function MemoryCard({ k, now }: { k: string; now: number }) {
  const t = useT();
  const rec: SrsRecord | undefined = useProgress().srs[k];
  const st = status(rec, now);
  const box = rec?.box ?? 0;
  const next = restText(REST_DAYS[Math.min(MAX_BOX, box + 1)], t);
  const title =
    st === "glowing"
      ? t(`お休み中（${restText(REST_DAYS[box], t)}）`, `Resting (${restText(REST_DAYS[box], t)})`)
      : st === "new"
        ? t("新しい単語", "New word")
        : box === 0
          ? t("もう一度練習", "Practise again")
          : t("復習の時間", "Time for a check");
  const sub =
    st === "glowing" ? backText(rec!.due, now, t) : t(`次のゲームに出てきます。正解すると${next}お休み`, `It's in your next game. Get it right and it rests ${next}`);
  return (
    <div className="glass mt-4 rounded-2xl px-4 py-3.5">
      <div className="flex items-center gap-3">
        <GlowDot glow={glow(rec, now)} className="h-3.5! w-3.5!" />
        <div className="min-w-0 flex-1 text-sm">
          <div className="font-extrabold">{title}</div>
          <div className="text-xs text-mute">{sub}</div>
        </div>
      </div>
      <Meter value={meter(rec, now)} label={t("記憶メーター", "Memory meter")} className="mt-3" />
      <div className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-1 text-[11px] font-bold" aria-label={t(`お休みの長さ：${box}段階目`, `Rests earned: ${box} of ${MAX_BOX}`)}>
        {REST_DAYS.slice(1).map((d, i) => {
          const step = i + 1;
          const on = step <= box;
          const now_ = st === "glowing" && step === box;
          return (
            <span key={d} className="flex items-center gap-1">
              {i > 0 && <span className={on ? "text-fire/60" : "text-white/20"}>›</span>}
              <span className={`rounded-full px-1.5 py-0.5 ${now_ ? "bg-fire/20 text-fire ring-1 ring-fire/40" : on ? "text-fire" : "text-white/35"}`}>{restText(d, t)}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

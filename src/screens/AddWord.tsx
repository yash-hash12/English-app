import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "../context";
import { COLLOCS } from "../content/collocations";
import { EXPR, PHRASAL, phraseText } from "../content/phrases";
import { getEntry, hasJapanese, lookAlikes, search, type Entry, type Row } from "../lib/dict";
import { useT, type T } from "../lib/i18n";
import { rowJa } from "../lib/session";
import { SOURCES } from "../lib/sources";
import { addWords, MAIN_DECK, useProgress, wordKey, type MyWord } from "../lib/store";
import { extractCandidates, findPhrases, markWord, type Candidate } from "../lib/text";
import { deckName, wordFromEntry } from "../lib/words";
import { Button, Chip, Icon, Segmented, Sentence, SpeakButton, TopBar, onEnter } from "../components/ui";
import CollocList from "../components/CollocList";
import { INPUT } from "../components/WordSheet";

type Sel = { kind: "entry"; key: string; entry: Entry } | { kind: "custom"; text: string };

// Remembered while the app is open, so adding several words from one episode is quick.
const memo = { source: "", sourceNote: "", deck: "" };
const PHRASES = [...PHRASAL.map(phraseText), ...COLLOCS.map((c) => c.c), ...EXPR.map((e) => e.w)];

const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))];

export default function AddWord({ initial, deck: deckProp }: { initial?: string; deck?: string }) {
  const { back } = useApp();
  const t = useT();
  const [mode, setMode] = useState<"word" | "text">("word");
  return (
    <div className="flex h-full flex-col">
      <TopBar title={t("単語を追加", "Add words")} onBack={back} />
      <div className="px-5 pb-2">
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { v: "word", label: <span className="inline-flex items-center gap-1.5 [&_svg]:h-4 [&_svg]:w-4">{Icon.search} {t("単語で探す", "Find a word")}</span> },
            { v: "text", label: <span className="inline-flex items-center gap-1.5 [&_svg]:h-4 [&_svg]:w-4">{Icon.text} {t("文から拾う", "From a text")}</span> },
          ]}
        />
      </div>
      {mode === "word" ? <FindWord initial={initial} deckProp={deckProp} /> : <FromText deckProp={deckProp} />}
    </div>
  );
}

// --- One word at a time ------------------------------------------------------------------

function FindWord({ initial, deckProp }: { initial?: string; deckProp?: string }) {
  const { idx, openWord, toast } = useApp();
  const t = useT();
  const p = useProgress();
  const [q, setQ] = useState(initial ?? "");
  const [sel, setSel] = useState<Sel | null>(null);
  const [loading, setLoading] = useState(false);
  const [meanings, setMeanings] = useState<string[]>([]);
  const [customJa, setCustomJa] = useState("");
  const [own, setOwn] = useState<string[]>([]); // meanings he wrote or picked from "more meanings"
  const [customEn, setCustomEn] = useState("");
  const [moreSenses, setMoreSenses] = useState(false);
  const [source, setSource] = useState(memo.source);
  const [sourceNote, setSourceNote] = useState(memo.sourceNote);
  const [deck, setDeck] = useState(deckProp || memo.deck || MAIN_DECK);
  const [found, setFound] = useState("");
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    const s = q.trim();
    if (!s || sel) return [];
    const out = search(idx, s, 8);
    // Typo? Offer words spelled alike.
    if (out.length < 3 && !hasJapanese(s) && /^[a-z]+$/i.test(s) && s.length >= 3) {
      for (const r of lookAlikes(idx, s, 4, new Set(out.map((o) => o.key)))) out.push(r);
    }
    return out;
  }, [q, sel, idx]);

  const choose = (r: Row) => {
    setLoading(true);
    getEntry(r.key)
      .then((e) => {
        if (e) {
          setSel({ kind: "entry", key: r.key, entry: e });
          setMeanings(e.j.slice(0, 2));
          setOwn([]);
          setCustomJa("");
        } else {
          setSel({ kind: "custom", text: r.w });
          setCustomJa(rowJa(r.ja));
        }
        setCustomEn("");
      })
      .finally(() => setLoading(false));
  };

  const startCustom = () => {
    setSel({ kind: "custom", text: q.trim() });
    setCustomJa("");
    setCustomEn("");
  };

  const reset = () => {
    setSel(null);
    setQ("");
    setFound("");
    setNote("");
    setShowNote(false);
    setCustomJa("");
    setMeanings([]);
    setOwn([]);
    setMoreSenses(false);
    window.setTimeout(() => inputRef.current?.focus(), 50);
  };

  const text = sel ? (sel.kind === "entry" ? sel.entry.w : sel.text.trim()) : "";
  const existing = text ? p.words[wordKey(text)] : undefined;
  // Dictionary meanings he tapped, his own ones, and whatever is still typed in the box.
  const ja = sel?.kind === "entry" ? uniq([...meanings, customJa.trim()]).join("、") : customJa.trim();
  // "予約、指定" becomes two meanings, each added once.
  const addOwn = (m: string) => {
    for (const v of m.split(/[、,，;；]/).map((x) => x.trim()).filter(Boolean)) {
      setMeanings((cur) => (cur.includes(v) ? cur : [...cur, v]));
      setOwn((cur) => (cur.includes(v) || sel?.kind !== "entry" || sel.entry.j.includes(v) ? cur : [...cur, v]));
    }
  };
  const addTyped = () => {
    addOwn(customJa);
    setCustomJa("");
  };
  const canAdd = !!text && !!ja && !existing && (sel?.kind !== "custom" || !hasJapanese(text));
  const foundMarked = found.trim() && text ? markWord(found, text, idx) : null;

  const add = () => {
    if (!sel || !canAdd) return;
    let w: Omit<MyWord, "added">;
    if (sel.kind === "entry") w = wordFromEntry(sel.entry, { ja, deck, source, sourceNote, found, note });
    else
      w = {
        text,
        ja,
        en: customEn.trim() || undefined,
        found: found.trim() || undefined,
        source: source || undefined,
        sourceNote: sourceNote.trim() || undefined,
        note: note.trim() || undefined,
        deck,
        custom: true,
      };
    addWords([w]);
    memo.source = source;
    memo.sourceNote = sourceNote;
    memo.deck = deck;
    setRecent((r) => [wordKey(text), ...r.filter((x) => x !== wordKey(text))].slice(0, 8));
    toast(t(`「${text}」を追加しました ✨`, `Added "${text}" ✨`));
    reset();
  };

  return (
    <div className="no-scrollbar flex-1 overflow-y-auto px-5 pb-10">
      {/* Search */}
      <div className="relative mt-2">
        <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-mute">{Icon.search}</span>
        <input
          ref={inputRef}
          value={sel ? text : q}
          onChange={(e) => {
            setSel(null);
            setQ(e.target.value);
          }}
          onFocus={() => sel && (setQ(text), setSel(null))}
          placeholder={t("英単語・フレーズ（日本語でもOK）", "English word or phrase (Japanese works too)")}
          className={`${INPUT} py-3.5 pr-11 pl-11 text-lg`}
          autoFocus={!initial}
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          aria-label={t("単語を検索", "Search a word")}
          onKeyDown={(e) => e.key === "Enter" && results[0] && choose(results[0])}
        />
        {(q || sel) && (
          <button aria-label={t("クリア", "Clear")} onClick={reset} className="absolute top-1/2 right-2 -translate-y-1/2 p-2 text-mute [&_svg]:h-5 [&_svg]:w-5">
            {Icon.close}
          </button>
        )}
      </div>

      {/* Recently added */}
      {!sel && !q && recent.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 px-1 text-xs font-extrabold tracking-[0.12em] text-mute uppercase">{t("今追加した単語", "Just added")}</div>
          <div className="flex flex-wrap gap-2">
            {recent.map((k) =>
              p.words[k] ? (
                <button key={k} onClick={() => openWord(k)} className="press rounded-full bg-fire/12 px-3 py-1.5 text-sm font-bold text-fire">
                  ✓ {p.words[k].text}
                </button>
              ) : null,
            )}
          </div>
        </div>
      )}
      {!sel && !q && !recent.length && <Tips t={t} />}

      {/* Suggestions */}
      {!sel && q.trim() && (
        <div className="anim-up mt-3 flex flex-col gap-1.5">
          {results.map((r) => {
            const have = !!p.words[r.key];
            return (
              <button key={r.key} onClick={() => (have ? openWord(r.key) : choose(r))} className="press glass flex items-center gap-3 rounded-2xl px-4 py-3 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] font-extrabold">{r.w}</span>
                  <span className="jp block truncate text-[13px] text-mute">{rowJa(r.ja)}</span>
                </span>
                {have ? <span className="shrink-0 text-xs font-black text-mint">✓ {t("追加済み", "Added")}</span> : <span className="text-mute">{Icon.chevron}</span>}
              </button>
            );
          })}
          {!hasJapanese(q) && /[a-z]/i.test(q) && (
            <button onClick={startCustom} className="press mt-1 flex items-center gap-3 rounded-2xl border border-dashed border-white/15 px-4 py-3 text-left text-sm font-bold text-mute">
              {Icon.pencil}
              <span className="min-w-0 flex-1 truncate">{t(`「${q.trim()}」を自分で登録する`, `Add "${q.trim()}" myself`)}</span>
            </button>
          )}
          {!results.length && hasJapanese(q) && <p className="px-1 py-4 text-center text-sm text-mute">{t("見つかりませんでした。英語で入れてみてね。", "Nothing found. Try typing it in English.")}</p>}
        </div>
      )}
      {loading && <div className="mt-6 text-center text-sm text-mute">…</div>}

      {/* Preview */}
      {sel && (
        <div className="anim-up mt-4">
          <div className="glass rounded-[24px] p-4">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-[30px] leading-tight font-black break-words">{text}</div>
                {sel.kind === "entry" && sel.entry.i && p.settings.showIpa && <div className="ipa text-sm text-mute">/{sel.entry.i}/</div>}
              </div>
              <SpeakButton text={text} className="h-11 w-11" />
            </div>

            {sel.kind === "entry" ? (
              <>
                <div className="mt-3 mb-2 text-xs font-extrabold tracking-[0.1em] text-mute uppercase">{t("覚えたい意味をタップ", "Tap the meaning(s) you want")}</div>
                <div className="flex flex-wrap gap-2">
                  {[...sel.entry.j, ...own].map((m) => (
                    <Chip key={m} on={meanings.includes(m)} onClick={() => setMeanings((cur) => (cur.includes(m) ? cur.filter((x) => x !== m) : [...cur, m]))}>
                      <span className="jp">{own.includes(m) ? "✏️ " : ""}{m}</span>
                    </Chip>
                  ))}
                </div>
                {(sel.entry.s?.length ?? 0) > 0 && (
                  <button onClick={() => setMoreSenses(!moreSenses)} className="mt-3 text-xs font-bold text-mute">
                    {moreSenses ? "▾" : "▸"} {t("ほかの意味", "More meanings")}
                  </button>
                )}
                {moreSenses && (
                  <div className="mt-2 flex flex-col gap-1.5">
                    {sel.entry.s!.map((s, i) => (
                      <button key={i} onClick={() => addOwn(shortSense(s))} className="jp press rounded-xl bg-white/5 px-3 py-2 text-left text-[13px] text-white/85">
                        {s}
                      </button>
                    ))}
                  </div>
                )}
                <div className="mt-3 flex gap-2">
                  {/* Return adds it, but not the return that confirms Japanese input. */}
                  <input value={customJa} onChange={(e) => setCustomJa(e.target.value)} onKeyDown={onEnter(addTyped)} placeholder={t("✏️ 自分の意味を追加（任意）", "✏️ Add your own meaning")} className={`${INPUT} min-w-0 flex-1 py-2.5`} aria-label={t("自分の意味", "My meaning")} enterKeyHint="done" />
                  <button onClick={addTyped} disabled={!customJa.trim()} className="press shrink-0 rounded-2xl bg-fire px-4 text-sm font-black text-ink disabled:opacity-30">
                    {t("追加", "Add")}
                  </button>
                </div>
                {sel.entry.d && <div className="mt-3 text-sm leading-snug text-mute">{sel.entry.d}</div>}
                {sel.entry.x?.[0] && (
                  <div className="mt-3 rounded-2xl bg-white/5 px-3.5 py-2.5">
                    <Sentence text={sel.entry.x[0][0]} className="block text-[15px]" />
                    <div className="jp text-[13px] text-mute">{sel.entry.x[0][1]}</div>
                  </div>
                )}
              </>
            ) : (
              <>
                <p className="mt-2 text-xs text-mute">{t("辞書にない単語です。意味を入れてね。", "Not in the dictionary. Add the meaning yourself.")}</p>
                <input value={customJa} onChange={(e) => setCustomJa(e.target.value)} placeholder={t("意味（日本語）", "Meaning (Japanese)")} className={`${INPUT} mt-3`} aria-label={t("意味（日本語）", "Meaning (Japanese)")} autoFocus />
                <input value={customEn} onChange={(e) => setCustomEn(e.target.value)} placeholder={t("英語の説明（任意）", "English definition (optional)")} className={`${INPUT} mt-2`} autoCapitalize="none" aria-label={t("英語の説明", "English definition")} />
              </>
            )}
          </div>

          {sel.kind === "entry" && <CollocList key={sel.key} word={text} deck={deck} limit={2} />}

          {existing ? (
            <div className="mt-4 rounded-2xl bg-mint/10 px-4 py-3 text-center text-sm font-bold text-mint">
              {t("もう単語帳に入っています", "Already in your words")}
              <button onClick={() => openWord(wordKey(text))} className="ml-2 underline">
                {t("開く", "Open")}
              </button>
            </div>
          ) : (
            <>
              <Group label={t("どこで見つけた？", "Where did you find it?")}>
                <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
                  {SOURCES.filter((s) => s.id !== "list").map((s) => (
                    <Chip key={s.id} on={source === s.id} onClick={() => setSource(source === s.id ? "" : s.id)}>
                      {s.emoji} {t(...s.name)}
                    </Chip>
                  ))}
                </div>
                <input
                  value={sourceNote}
                  onChange={(e) => setSourceNote(e.target.value)}
                  placeholder={t("作品名・場所など（例：ONE PIECE 12話）", "Title or place (e.g. ONE PIECE ep. 12)")}
                  className={`${INPUT} mt-2 py-2.5`}
                  aria-label={t("作品名・場所", "Title or place")}
                />
              </Group>

              <Group label={t("見つけた英文（任意）", "The sentence you saw (optional)")}>
                <textarea
                  value={found}
                  onChange={(e) => setFound(e.target.value)}
                  rows={2}
                  placeholder={t("例：I made a reservation for two.", "e.g. I made a reservation for two.")}
                  className={`${INPUT} resize-none py-2.5`}
                  autoCapitalize="sentences"
                  aria-label={t("見つけた英文", "The sentence you saw")}
                />
                {found.trim() && (
                  <div className="mt-1.5 px-1 text-xs">
                    {foundMarked ? (
                      <span className="text-mint">
                        ✓ <Sentence text={foundMarked} /> — {t("ゲームでも出てきます", "it will show up in games")}
                      </span>
                    ) : (
                      <span className="text-mute">{t("この文に単語が見つかりません（メモとして保存されます）", "The word isn't in this sentence (saved as a note)")}</span>
                    )}
                  </div>
                )}
              </Group>

              {p.decks.length > 1 && (
                <Group label={t("デッキ", "Deck")}>
                  <div className="flex flex-wrap gap-2">
                    {p.decks.map((d) => (
                      <Chip key={d.id} on={deck === d.id} onClick={() => setDeck(d.id)}>
                        {d.emoji} {deckName(d, t)}
                      </Chip>
                    ))}
                  </div>
                </Group>
              )}

              {showNote ? (
                <Group label={t("メモ", "Note")}>
                  <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder={t("覚え方、似ている単語など", "A way to remember it, similar words…")} className={`${INPUT} resize-none py-2.5`} aria-label={t("メモ", "Note")} />
                </Group>
              ) : (
                <button onClick={() => setShowNote(true)} className="mt-4 px-1 text-sm font-bold text-mute">
                  + {t("メモを書く", "Add a note")}
                </button>
              )}

              <Button className="mt-6 w-full text-lg" disabled={!canAdd} onClick={add}>
                <span className="inline-flex items-center gap-2">
                  {Icon.plus} {t("単語帳に追加", "Add to my words")}
                </span>
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** "(劇場の座席・ホテルなどの)予約,指定" → "予約、指定" */
function shortSense(s: string) {
  return s
    .replace(/\([^)]*\)|（[^）]*）/g, "")
    .split(/[;；]/)[0]
    .split(/[,，、]/)
    .slice(0, 2)
    .join("、")
    .trim();
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-5" role="group" aria-label={label}>
      <div className="mb-2 px-1 text-[13px] font-extrabold tracking-[0.1em] text-mute uppercase">{label}</div>
      {children}
    </div>
  );
}

function Tips({ t }: { t: T }) {
  const tips: [string, string, string][] = [
    ["🔎", "英語でも日本語でも検索できます（例：reserve / 予約）", "Search in English or Japanese (e.g. reserve / 予約)"],
    ["🔤", "went → go のように、変化した形でも見つかります", "Changed forms work too: went → go"],
    ["📋", "歌詞やメッセージを貼り付けると、まとめて拾えます", "Paste lyrics or a message to pick up several words"],
    ["🧩", "give up、heavy rain などのフレーズも入っています", "Phrases like give up and heavy rain are included"],
  ];
  return (
    <div className="mt-6 flex flex-col gap-2">
      {tips.map(([e, ja, en]) => (
        <div key={ja} className="flex items-center gap-3 rounded-2xl bg-white/4 px-4 py-3 text-sm text-white/80">
          <span className="text-lg">{e}</span>
          {t(ja, en)}
        </div>
      ))}
    </div>
  );
}

// --- Many words from a pasted text -----------------------------------------------------------

function FromText({ deckProp }: { deckProp?: string }) {
  const { idx, back, toast } = useApp();
  const t = useT();
  const p = useProgress();
  const [text, setText] = useState("");
  const [cands, setCands] = useState<Candidate[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [source, setSource] = useState(memo.source);
  const [sourceNote, setSourceNote] = useState(memo.sourceNote);
  const [deck, setDeck] = useState(deckProp || memo.deck || MAIN_DECK);
  const [busy, setBusy] = useState(false);

  useEffect(() => setCands(null), [text]);

  const scan = () => {
    const have = new Set(Object.keys(p.words));
    const phrases = findPhrases(text, idx, PHRASES, have);
    const words = extractCandidates(text, idx, have).filter((c) => !phrases.some((ph) => ph.key === c.key));
    setCands([...phrases, ...words]);
    setPicked(new Set());
  };

  const add = async () => {
    if (!cands) return;
    setBusy(true);
    const list: Omit<MyWord, "added">[] = [];
    for (const c of cands) {
      if (!picked.has(c.key)) continue;
      const e = await getEntry(c.key);
      if (e) list.push(wordFromEntry(e, { deck, source, sourceNote, found: c.sentence }));
      else list.push({ text: c.row.w, ja: rowJa(c.row.ja), deck, source: source || undefined, sourceNote: sourceNote.trim() || undefined, found: c.sentence });
    }
    const n = addWords(list);
    memo.source = source;
    memo.sourceNote = sourceNote;
    memo.deck = deck;
    setBusy(false);
    toast(t(`${n}語を追加しました ✨`, `Added ${n} words ✨`));
    back();
  };

  return (
    <div className="no-scrollbar flex-1 overflow-y-auto px-5 pb-10">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        placeholder={t("英語の文章を貼り付けてください（歌詞、セリフ、メッセージなど）。知らない単語を選んで追加できます。", "Paste English text (lyrics, lines, a message…). Then pick the words you want.")}
        className={`${INPUT} mt-2 resize-none leading-relaxed`}
        autoCapitalize="sentences"
        aria-label={t("英語の文章", "English text")}
      />
      <Button className="mt-3 w-full" disabled={!text.trim()} onClick={scan}>
        {t("単語を探す", "Find words")}
      </Button>

      {cands && (
        <div className="anim-up mt-5">
          {cands.length === 0 ? (
            <p className="py-6 text-center text-sm text-mute">{t("新しい単語は見つかりませんでした", "No new words found")}</p>
          ) : (
            <>
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-[13px] font-extrabold tracking-[0.1em] text-mute uppercase">{t(`${cands.length}語（難しい順）`, `${cands.length} words (hardest first)`)}</span>
                <button onClick={() => setPicked(picked.size === cands.length ? new Set() : new Set(cands.map((c) => c.key)))} className="text-xs font-bold text-fire">
                  {picked.size === cands.length ? t("全部はずす", "Clear all") : t("全部選ぶ", "Select all")}
                </button>
              </div>
              <div className="flex flex-col gap-1.5">
                {cands.map((c) => {
                  const on = picked.has(c.key);
                  const changed = c.surface.toLowerCase() !== c.row.w.toLowerCase();
                  return (
                    <button
                      key={c.key}
                      onClick={() => {
                        const n = new Set(picked);
                        if (on) n.delete(c.key);
                        else n.add(c.key);
                        setPicked(n);
                      }}
                      aria-pressed={on}
                      className={`press flex items-center gap-3 rounded-2xl px-4 py-2.5 text-left transition ${on ? "bg-fire/12 ring-1 ring-fire/40" : "glass"}`}
                    >
                      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-black ${on ? "bg-fire text-ink" : "bg-white/10"}`}>{on ? "✓" : ""}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-extrabold">
                          {c.row.w}
                          {changed && <span className="ml-1.5 text-xs font-bold text-mute">← {c.surface}</span>}
                        </span>
                        <span className="jp block truncate text-[13px] text-mute">{rowJa(c.row.ja)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5">
                <div className="mb-2 px-1 text-[13px] font-extrabold tracking-[0.1em] text-mute uppercase">{t("どこで見つけた？", "Where did you find it?")}</div>
                <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
                  {SOURCES.filter((s) => s.id !== "list").map((s) => (
                    <Chip key={s.id} on={source === s.id} onClick={() => setSource(source === s.id ? "" : s.id)}>
                      {s.emoji} {t(...s.name)}
                    </Chip>
                  ))}
                </div>
                <input value={sourceNote} onChange={(e) => setSourceNote(e.target.value)} placeholder={t("作品名・場所など", "Title or place")} className={`${INPUT} mt-2 py-2.5`} aria-label={t("作品名・場所", "Title or place")} />
              </div>
              {p.decks.length > 1 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {p.decks.map((d) => (
                    <Chip key={d.id} on={deck === d.id} onClick={() => setDeck(d.id)}>
                      {d.emoji} {deckName(d, t)}
                    </Chip>
                  ))}
                </div>
              )}
              <p className="mt-3 px-1 text-xs text-mute">{t("見つけた文も一緒に保存されて、ゲームに出てきます。", "The sentence each word came from is saved too, and shows up in games.")}</p>
              <Button className="mt-4 w-full text-lg" disabled={!picked.size || busy} onClick={() => void add()}>
                {busy ? "…" : t(`選んだ${picked.size}語を追加`, `Add ${picked.size} word${picked.size === 1 ? "" : "s"}`)}
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}


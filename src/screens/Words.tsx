import { useMemo, useState } from "react";
import { useApp } from "../context";
import { useT } from "../lib/i18n";
import { glow, status, type Status } from "../lib/memory";
import { MIN_WORDS, mySession } from "../lib/session";
import { sourceOf } from "../lib/sources";
import { meter } from "../lib/srs";
import { addDeck, getProgress, MAIN_DECK, removeDeck, updateDeck, useProgress } from "../lib/store";
import { deckName } from "../lib/words";
import GamePicker from "../components/GamePicker";
import { Button, Chip, GlowDot, Icon, Meter, Section, Sheet, onEnter } from "../components/ui";
import { INPUT } from "../components/WordSheet";

type Filter = "all" | Status;
type Sort = "new" | "abc" | "weak";

const EMOJIS = ["📗", "📘", "📙", "📕", "📒", "⭐", "🎮", "📺", "🎵", "💼", "✈️", "🏫", "🍜", "⚽", "💬", "🔥"];

export default function Words() {
  const { idx, go, openWord } = useApp();
  const t = useT();
  const p = useProgress();
  const [deck, setDeck] = useState<string>("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("new");
  const [q, setQ] = useState("");
  const [editDeck, setEditDeck] = useState<string | "new" | null>(null);
  const [picker, setPicker] = useState(false);
  const now = Date.now();
  const all = Object.keys(p.words);
  const inDeck = deck ? all.filter((k) => p.words[k].deck === deck) : all;

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    let list = inDeck.filter((k) => filter === "all" || status(p.srs[k], now) === filter);
    if (s) list = list.filter((k) => k.includes(s) || p.words[k].ja.includes(s) || (p.words[k].sourceNote ?? "").toLowerCase().includes(s));
    if (sort === "new") list.sort((a, b) => p.words[b].added - p.words[a].added);
    else if (sort === "abc") list.sort((a, b) => a.localeCompare(b));
    else list.sort((a, b) => glow(p.srs[a], now) - glow(p.srs[b], now));
    return list;
  }, [inDeck, filter, sort, q, p, now]);

  const currentDeck = p.decks.find((d) => d.id === deck);

  return (
    <div className="no-scrollbar h-full overflow-y-auto px-5 pb-36">
      <header className="safe-top flex items-center justify-between pt-5">
        <div>
          <h1 className="text-3xl font-black tracking-tight">{t("単語帳", "My words")}</h1>
          <div className="text-sm font-bold text-mute">{t(`${all.length}語`, `${all.length} words`)}</div>
        </div>
        <button onClick={() => go({ name: "add", deck: deck || undefined })} className="press grad-fire flex h-12 items-center gap-1.5 rounded-2xl px-4 font-black text-ink shadow-[0_10px_24px_-8px_rgba(170,230,90,0.55)]">
          {Icon.plus} {t("追加", "Add")}
        </button>
      </header>

      {/* Decks */}
      <div className="no-scrollbar -mx-5 mt-5 flex gap-2 overflow-x-auto px-5 pb-1">
        <Chip on={deck === ""} onClick={() => setDeck("")}>
          {t("すべて", "All")} <span className="opacity-60">{all.length}</span>
        </Chip>
        {p.decks.map((d) => (
          <Chip key={d.id} on={deck === d.id} onClick={() => setDeck(d.id)}>
            {d.emoji} {deckName(d, t)} <span className="opacity-60">{all.filter((k) => p.words[k].deck === d.id).length}</span>
          </Chip>
        ))}
        <button onClick={() => setEditDeck("new")} className="press shrink-0 rounded-full border border-dashed border-white/20 px-3.5 py-2 text-sm font-bold text-mute">
          + {t("デッキ", "Deck")}
        </button>
      </div>

      {currentDeck && (
        <div className="anim-up mt-3 flex gap-2">
          <Button className="flex flex-1 items-center justify-center gap-2 py-3" disabled={inDeck.length < MIN_WORDS} onClick={() => setPicker(true)}>
            {Icon.play} {t("このデッキで遊ぶ", "Play this deck")}
          </Button>
          <Button variant="ghost" className="flex items-center gap-1.5 py-3" onClick={() => setEditDeck(currentDeck.id)}>
            {Icon.pencil}
          </Button>
        </div>
      )}
      {currentDeck && inDeck.length < MIN_WORDS && <p className="mt-2 text-center text-xs text-mute">{t(`${MIN_WORDS}語以上で遊べます`, `Needs ${MIN_WORDS}+ words to play`)}</p>}

      {all.length > 0 && (
        <>
          <div className="relative mt-4">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-mute">{Icon.search}</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("単語・意味で検索", "Search words or meanings")}
              className={`${INPUT} pl-11`}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              type="search"
              aria-label={t("検索", "Search")}
            />
          </div>
          <div className="no-scrollbar -mx-5 mt-3 flex items-center gap-2 overflow-x-auto px-5">
            {(
              [
                ["all", t("すべて", "All")],
                ["fading", t("復習", "To check")],
                ["new", t("新しい", "New")],
                ["glowing", t("お休み中", "Resting")],
              ] as [Filter, string][]
            ).map(([f, label]) => (
              <Chip key={f} on={filter === f} onClick={() => setFilter(f)} className="py-1.5 text-[13px]">
                {label}
              </Chip>
            ))}
            <span className="mx-1 h-5 w-px shrink-0 bg-white/10" />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="shrink-0 rounded-full bg-white/7 px-3 py-1.5 text-[13px] font-bold text-white/85 focus:outline-none"
              aria-label={t("並び順", "Sort")}
            >
              <option value="new">{t("新しい順", "Newest")}</option>
              <option value="abc">ABC</option>
              <option value="weak">{t("弱い順", "Weakest")}</option>
            </select>
          </div>
        </>
      )}

      <Section className="mt-4!">
        {shown.length ? (
          <div className="flex flex-col gap-2">
            {shown.slice(0, 400).map((k) => {
              const w = p.words[k];
              const src = sourceOf(w.source);
              return (
                <button key={k} onClick={() => openWord(k)} className="press glass flex items-center gap-3 rounded-2xl px-4 py-3 text-left">
                  <GlowDot glow={glow(p.srs[k], now)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[17px] font-extrabold">{w.text}</span>
                    <span className="jp block truncate text-[13px] text-mute">{w.ja}</span>
                  </span>
                  {w.mine?.length ? <span className="text-xs text-fire">✍️{w.mine.length}</span> : null}
                  {src && <span className="text-base">{src.emoji}</span>}
                  <Meter value={meter(p.srs[k], now)} label={t("記憶メーター", "Memory meter")} className="w-14 shrink-0" />
                </button>
              );
            })}
          </div>
        ) : (
          <div className="glass flex flex-col items-center gap-3 rounded-[24px] px-6 py-10 text-center">
            <span className="text-4xl">{all.length ? "🔍" : "🌱"}</span>
            <p className="text-sm text-mute">
              {all.length
                ? t("見つかりませんでした", "Nothing found")
                : t("まだ単語がありません。見つけた単語を追加しよう！", "No words yet. Add the words you find!")}
            </p>
            {!inDeck.length && (
              <Button onClick={() => go({ name: "add", deck: deck || undefined })} className="mt-1">
                {t("単語を追加", "Add a word")}
              </Button>
            )}
          </div>
        )}
      </Section>

      {editDeck && <DeckSheet id={editDeck} onClose={(id) => (setEditDeck(null), id !== undefined && setDeck(id))} />}
      {picker && currentDeck && (
        <GamePicker
          title={`${currentDeck.emoji} ${deckName(currentDeck, t)}`}
          sub={t(`${inDeck.length}語`, `${inDeck.length} words`)}
          onClose={() => setPicker(false)}
          onPick={(game) => {
            setPicker(false);
            go({ name: "game", game, makeSession: () => mySession(idx, getProgress(), { deck: currentDeck.id, title: deckName(currentDeck, t) }) });
          }}
        />
      )}
    </div>
  );
}

/** Create or edit a deck. Closing returns the deck to select ("" after a delete). */
function DeckSheet({ id, onClose }: { id: string; onClose: (select?: string) => void }) {
  const t = useT();
  const p = useProgress();
  const existing = id === "new" ? null : p.decks.find((d) => d.id === id);
  // Main's stored name is empty so it reads メイン or Main with the menu language; keep it so.
  const isMain = existing?.id === MAIN_DECK;
  const [name, setName] = useState(existing?.name ?? "");
  const nameOk = !!name.trim() || isMain;
  const [emoji, setEmoji] = useState(existing?.emoji ?? EMOJIS[(p.decks.length + 1) % EMOJIS.length]);
  const [confirm, setConfirm] = useState(false);
  const save = () => {
    if (!nameOk) return;
    if (existing) {
      updateDeck(existing.id, { name: name.trim(), emoji });
      onClose(existing.id);
    } else onClose(addDeck(name, emoji));
  };
  return (
    <Sheet onClose={() => onClose()} label={t("デッキ", "Deck")}>
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-2xl font-black">{existing ? t("デッキを編集", "Edit deck") : t("新しいデッキ", "New deck")}</h2>
      </div>
      <p className="mt-1 text-sm text-mute">{t("例：アニメ、ゲーム、TOEIC、旅行…", "e.g. Anime, Games, TOEIC, Travel…")}</p>
      <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={onEnter(save)} enterKeyHint="done" placeholder={isMain && existing ? deckName(existing, t) : t("デッキの名前", "Deck name")} className={`${INPUT} mt-4`} autoFocus={!existing} maxLength={24} aria-label={t("デッキの名前", "Deck name")} />
      <Button className="mt-3 w-full" disabled={!nameOk} onClick={save}>
        {existing ? t("保存", "Save") : t("作成", "Create")}
      </Button>
      <div className="mt-5 mb-2 px-1 text-[13px] font-extrabold tracking-[0.1em] text-mute uppercase">{t("アイコン", "Icon")}</div>
      <div className="grid grid-cols-8 gap-2">
        {EMOJIS.map((e) => (
          <button key={e} onClick={() => setEmoji(e)} aria-pressed={emoji === e} className={`press flex aspect-square items-center justify-center rounded-xl text-xl ${emoji === e ? "bg-fire/25 ring-2 ring-fire" : "bg-white/6"}`}>
            {e}
          </button>
        ))}
      </div>
      {existing && existing.id !== MAIN_DECK && (
        <Button
          variant="danger"
          className="mt-6 w-full"
          onClick={() => {
            if (!confirm) return setConfirm(true);
            removeDeck(existing.id);
            onClose("");
          }}
        >
          {confirm ? t("削除する（単語はメインに移ります）", "Delete (words move to Main)") : t("デッキを削除", "Delete deck")}
        </Button>
      )}
    </Sheet>
  );
}

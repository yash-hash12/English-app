import { DECK_GAMES, GAMES } from "../context";
import { useT } from "../lib/i18n";
import type { DeckGame } from "../lib/session";
import { canSpeak } from "../lib/speech";
import { Icon, Sheet, Stars } from "./ui";

/** Choose one of the six word games (for a deck or a built-in level). */
export default function GamePicker({ title, sub, onPick, onClose, stars }: { title: string; sub?: string; onPick: (g: DeckGame) => void; onClose: () => void; stars?: (g: DeckGame) => number }) {
  const t = useT();
  return (
    <Sheet onClose={onClose} label={title}>
      <h2 className="text-2xl font-black">{title}</h2>
      {sub && <p className="mt-1 text-sm text-mute">{sub}</p>}
      <div className="stagger mt-4 grid grid-cols-2 gap-3">
        {DECK_GAMES.map((g) => (
          <GameCard key={g} id={g} disabled={g === "listen" && !canSpeak()} onClick={() => onPick(g)} stars={stars ? <Stars n={stars(g)} className="text-sm" /> : undefined} />
        ))}
      </div>
      <p className="mt-4 text-center text-xs text-mute">{t("どのゲームでも、遊んだ単語の記憶が光ります。", "Every game makes the words you play glow.")}</p>
    </Sheet>
  );
}

export function GameCard({ id, onClick, disabled, stars, small = false }: { id: keyof typeof GAMES; onClick: () => void; disabled?: boolean; stars?: React.ReactNode; small?: boolean }) {
  const t = useT();
  const g = GAMES[id];
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className={`press relative overflow-hidden rounded-[24px] p-4 text-left shadow-[0_14px_30px_-14px_rgba(0,0,0,0.7)] disabled:opacity-40 ${small ? "h-32" : "h-36"}`}
      style={{ background: `linear-gradient(140deg, ${g.from}, ${g.to})` }}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_0%,rgba(255,255,255,0.35),transparent_55%)]" />
      <span className="jp pointer-events-none absolute -right-2 -bottom-6 text-[92px] leading-none text-white/25">{g.glyph}</span>
      <div className="relative flex h-full flex-col">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/25 text-white backdrop-blur">{Icon.play}</span>
        <span className="mt-auto text-lg leading-tight font-black text-white drop-shadow">{t(...g.name)}</span>
        <span className="text-[11px] leading-snug font-bold text-white/90">{t(...g.tagline)}</span>
        {stars && <span className="absolute top-1 right-0">{stars}</span>}
      </div>
    </button>
  );
}

import { useMemo, useState, type ComponentType } from "react";
import { useApp, type GameProps, type GameResult, type ResultInfo, type Route, type SpecialProps } from "../context";
import { useT } from "../lib/i18n";
import { status } from "../lib/memory";
import type { DeckGame, Item, Session, SpecialGame } from "../lib/session";
import { setsOf, specialKey } from "../lib/special";
import { getProgress, recordGame } from "../lib/store";
import { Button } from "../components/ui";
import Slice from "../games/Slice";
import Stack from "../games/Stack";
import Spell from "../games/Spell";
import Match from "../games/Match";
import Listen from "../games/Listen";
import Gap from "../games/Gap";
import Sounds from "../games/Sounds";
import Trap from "../games/Trap";
import Phrase from "../games/Phrase";
import Colloc from "../games/Colloc";
import Results from "./Results";

const DECK: Record<DeckGame, ComponentType<GameProps>> = { slice: Slice, stack: Stack, spell: Spell, match: Match, listen: Listen, gap: Gap };
const SPECIAL: Record<SpecialGame, ComponentType<SpecialProps>> = { sounds: Sounds, trap: Trap, phrase: Phrase, colloc: Colloc };

export type GameRoute = Extract<Route, { name: "game" | "special" }>;

export function starsFor(r: GameResult): number {
  if (r.stars !== undefined) return r.stars;
  if (r.failed) return 0;
  const acc = r.correct / Math.max(1, r.total);
  return acc >= 0.9 ? 3 : acc >= 0.7 ? 2 : acc >= 0.4 ? 1 : 0; // under 40%: "One more try!"
}

/** A word from a built-in list, ready to add to Andy's words from the results. */
export function addFromItem(item: Item): ResultInfo["add"] {
  return {
    text: item.text,
    ja: item.ja,
    en: item.en,
    ipa: item.ipa,
    ex: item.ex
      .filter((e) => !e.mine)
      .slice(0, 3)
      .map((e) => [e.en, e.ja ?? ""] as [string, string]),
    source: "list",
  };
}

function infoFromSession(s: Session, keys: string[]): Record<string, ResultInfo> {
  const out: Record<string, ResultInfo> = {};
  for (const k of keys) {
    const item = s.pool.find((i) => i.id === k) ?? s.items.find((i) => i.id === k);
    if (item) out[k] = { text: item.text, ja: item.ja, add: s.mode === "list" ? addFromItem(item) : undefined };
  }
  return out;
}

interface Final {
  result: GameResult;
  stars: number;
  xp: number;
  relit: Map<string, "lit" | "relit">;
}

/** Builds a round, runs the chosen game, records the result, then shows the results. */
export default function GameHost({ route }: { route: GameRoute }) {
  const { back, go } = useApp();
  const t = useT();
  const [round, setRound] = useState(0);
  const [final, setFinal] = useState<Final | null>(null);
  // A fresh round (new order, new choices) each time "Play again" is pressed.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const session = useMemo(() => (route.name === "game" ? route.makeSession() : null), [route, round]);

  const finish = (result: GameResult) => {
    const before = getProgress();
    // Words in Andy's list that weren't glowing before this game and were answered right.
    const relit = new Map<string, "lit" | "relit">();
    for (const [k, ok] of Object.entries(result.results)) {
      if (!ok || !before.words[k]) continue;
      const st = status(before.srs[k]);
      if (st !== "glowing") relit.set(k, st === "new" ? "lit" : "relit");
    }
    const info = { ...(session ? infoFromSession(session, Object.keys(result.results)) : {}), ...(result.info ?? {}) };
    const stars = starsFor(result);
    const key = route.name === "special" ? specialKey(route.game, route.set) : session?.key ? `${session.key}:${route.game}` : "";
    const xp = recordGame({ key, stars, score: result.score, results: result.results, correct: result.correct, total: result.total });
    setFinal({ result: { ...result, info }, stars, xp, relit });
  };

  const again = () => {
    setFinal(null);
    setRound((r) => r + 1);
  };

  if (session && !session.items.length)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
        <div className="text-6xl">🌱</div>
        <p className="max-w-xs leading-relaxed text-white/85">{t("遊べる単語がまだありません。まず単語を追加しよう！", "No words to play with yet. Add a few words first!")}</p>
        <Button onClick={() => go({ name: "add" })}>{t("単語を追加", "Add words")}</Button>
        <Button variant="ghost" onClick={back}>
          {t("戻る", "Back")}
        </Button>
      </div>
    );

  if (final) {
    let onNext: (() => void) | undefined;
    if (route.name === "special") {
      const [base, mode] = route.set.split(":");
      const sets = setsOf(route.game);
      const at = sets.indexOf(base);
      const nextSet = at >= 0 ? sets[at + 1] : undefined; // "My words" has no next set
      if (nextSet) onNext = () => go({ name: "special", game: route.game, set: mode ? `${nextSet}:${mode}` : nextSet });
    }
    return <Results route={route} session={session} result={final.result} stars={final.stars} xp={final.xp} relit={final.relit} onDone={back} onAgain={again} onNext={onNext} />;
  }

  if (route.name === "special") {
    const Game = SPECIAL[route.game];
    return <Game key={round} set={route.set} onDone={finish} onQuit={back} />;
  }
  const Game = DECK[route.game];
  return <Game key={round} session={session!} onDone={finish} onQuit={back} />;
}

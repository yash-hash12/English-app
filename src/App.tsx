import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { loadIndex, type Index } from "./lib/dict";
import { useT } from "./lib/i18n";
import { usePwa } from "./lib/pwa";
import { saveProblem, useProgress } from "./lib/store";
import { Ctx, type Route, type Tab } from "./context";
import { Button, Fireflies, Icon, Logo, Toast } from "./components/ui";
import WordSheet from "./components/WordSheet";
import ErrorBoundary from "./components/ErrorBoundary";
import UseItSheet from "./components/UseItSheet";
import Today from "./screens/Today";
import Words from "./screens/Words";
import Lists from "./screens/Lists";
import Stats from "./screens/Stats";
import AddWord from "./screens/AddWord";
import Settings from "./screens/Settings";
import GameHost from "./screens/GameHost";

export default function App() {
  const t = useT();
  const lang = useProgress().settings.lang;
  const [idx, setIdx] = useState<Index | null>(null);
  const [error, setError] = useState(false);
  const [tab, setTab] = useState<Tab>("today");
  const [overlay, setOverlay] = useState<Route | null>(null);
  const [overlayId, setOverlayId] = useState(0); // remounts the overlay screen for each new route
  const [word, setWord] = useState<string | null>(null);
  const [useIt, setUseIt] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  const pwa = usePwa();

  const load = useCallback(() => {
    setError(false);
    loadIndex().then(setIdx, () => setError(true));
  }, []);
  useEffect(load, [load]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // A quick double tap on "back" must not step back twice (out of the app, in a browser).
  const leaving = useRef(false);

  // The phone's back gesture / browser back closes the overlay screen.
  useEffect(() => {
    if (history.state?.overlay) history.replaceState(null, ""); // left over from before a reload
    const onPop = () => {
      leaving.current = false;
      setOverlay(null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const go = useCallback((r: Route) => {
    setWord(null);
    setUseIt(null);
    if (r.name === "tab") {
      if (history.state?.overlay && !leaving.current) {
        leaving.current = true;
        history.back();
      }
      setOverlay(null);
      setTab(r.tab);
      return;
    }
    if (!history.state?.overlay) history.pushState({ overlay: true }, "");
    setOverlay(r);
    setOverlayId((n) => n + 1);
  }, []);
  const back = useCallback(() => {
    setWord(null);
    setUseIt(null);
    if (history.state?.overlay && !leaving.current) {
      leaving.current = true;
      history.back();
    } else setOverlay(null);
  }, []);
  const showToast = useCallback((text: string) => setToast({ text, id: Date.now() }), []);
  const hideToast = useCallback(() => setToast(null), []);

  // The phone stopped saving (full?): say so once. Today and Settings keep showing it.
  const failing = saveProblem();
  useEffect(() => {
    if (failing) showToast(t("⚠️ 保存できませんでした", "⚠️ Couldn't save"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [failing]);

  if (error)
    return (
      <div className="sky flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
        <div className="text-6xl">🌙</div>
        <p className="font-bold">{t("単語データを読み込めませんでした。", "Couldn't load the word data.")}</p>
        <p className="text-sm text-mute">{t("インターネットにつないで、もう一度試してください。", "Connect to the internet and try again.")}</p>
        <Button onClick={load}>{t("もう一度", "Try again")}</Button>
      </div>
    );

  if (!idx)
    return (
      <div className="sky relative flex h-full flex-col items-center justify-center gap-6">
        <Fireflies n={12} />
        <div className="relative">
          <div className="absolute inset-0 rounded-full bg-fire/30 blur-2xl" />
          <Logo className="anim-float relative text-5xl" />
        </div>
        <div className="text-xs font-extrabold tracking-[0.3em] text-mute uppercase">{t("ホタルを起こしています…", "Waking the fireflies…")}</div>
      </div>
    );

  const tabs: { id: Tab; label: string; icon: ReactNode }[] = [
    { id: "today", label: t("今日", "Today"), icon: Icon.sun },
    { id: "words", label: t("単語帳", "My words"), icon: Icon.cards },
    { id: "lists", label: t("リスト", "Lists"), icon: Icon.list },
    { id: "stats", label: t("記録", "Stats"), icon: Icon.chart },
  ];

  return (
    <Ctx.Provider value={{ idx, go, back, toast: showToast, openWord: setWord, openUseIt: setUseIt }}>
      <div className="sky relative mx-auto flex h-full max-w-md flex-col overflow-hidden">
        <main className="relative flex-1 overflow-hidden">
          <ErrorBoundary key={tab} inline>
            {tab === "today" && <Today />}
            {tab === "words" && <Words />}
            {tab === "lists" && <Lists />}
            {tab === "stats" && <Stats />}
          </ErrorBoundary>
        </main>

        <nav className="safe-bottom pointer-events-none absolute inset-x-0 bottom-0 z-30 px-4 pb-3">
          <div className="glass pointer-events-auto mx-auto flex max-w-md items-center justify-around rounded-[26px] bg-night/70 px-2 py-2">
            {tabs.map((x) => {
              const active = tab === x.id;
              return (
                <button
                  key={x.id}
                  onClick={() => go({ name: "tab", tab: x.id })}
                  aria-current={active ? "page" : undefined}
                  className={`press flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 transition ${active ? "text-fire" : "text-mute"}`}
                >
                  <span className={`flex h-8 w-12 items-center justify-center rounded-full transition ${active ? "bg-fire/15" : ""}`}>{x.icon}</span>
                  <span className="text-[11px] font-extrabold">{x.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {overlay?.name === "add" && (
          <div className="sky absolute inset-0 z-40">
            <ErrorBoundary key={overlayId} onBack={back}>
              <AddWord initial={overlay.text} deck={overlay.deck} />
            </ErrorBoundary>
          </div>
        )}
        {overlay?.name === "settings" && (
          <div className="sky absolute inset-0 z-40">
            <ErrorBoundary key={overlayId} onBack={back}>
              <Settings />
            </ErrorBoundary>
          </div>
        )}
        {(overlay?.name === "game" || overlay?.name === "special") && (
          <div className="sky absolute inset-0 z-40">
            <ErrorBoundary key={overlayId} onBack={back}>
              <GameHost route={overlay} />
            </ErrorBoundary>
          </div>
        )}

        {word && (
          <ErrorBoundary key={word} onBack={() => setWord(null)}>
            <WordSheet k={word} onClose={() => setWord(null)} />
          </ErrorBoundary>
        )}
        {useIt && (
          <ErrorBoundary key={useIt} onBack={() => setUseIt(null)}>
            <UseItSheet k={useIt} onClose={() => setUseIt(null)} />
          </ErrorBoundary>
        )}

        {pwa.needRefresh && (
          <div className="safe-top pointer-events-none fixed inset-x-0 top-0 z-[65] flex justify-center px-4 pt-3">
            <div className="anim-up glass pointer-events-auto flex items-center gap-3 rounded-2xl bg-night/90 py-2 pr-2 pl-4 text-sm font-bold">
              {t("新しいバージョンがあります", "A new version is ready")}
              <button onClick={() => pwa.update?.()} className="press grad-fire rounded-xl px-3 py-1.5 font-black text-ink">
                {t("更新", "Update")}
              </button>
            </div>
          </div>
        )}
        {toast && <Toast key={toast.id} text={toast.text} onDone={hideToast} />}
      </div>
    </Ctx.Provider>
  );
}

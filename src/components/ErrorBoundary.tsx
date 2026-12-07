import { Component, type ErrorInfo, type ReactNode } from "react";
import { tNow } from "../lib/i18n";

interface Props {
  children: ReactNode;
  /** Leave the screen that crashed (close the game, the panel…). Without it, only reload is offered. */
  onBack?: () => void;
  /** Fill only the parent (a tab), so the tab bar stays usable. */
  inline?: boolean;
}

/**
 * If something inside crashes, show a way out instead of a blank screen. A home-screen app
 * has no browser buttons, so a blank screen would leave Andy stuck until he closes the app.
 */
export default class ErrorBoundary extends Component<Props, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Crashed:", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    const t = tNow;
    const { onBack, inline } = this.props;
    return (
      <div className={`sky flex flex-col items-center justify-center gap-3 p-8 text-center ${inline ? "absolute inset-0" : "fixed inset-0 z-[80]"}`} role="alert">
        <div className="text-5xl">🙈</div>
        <p className="mt-2 text-lg font-black">{t("エラーが起きました", "Something went wrong")}</p>
        <p className="max-w-xs text-sm leading-relaxed text-mute">{t("単語や記録は消えていません。", "Your words and progress are safe.")}</p>
        {onBack && (
          <button
            onClick={() => {
              this.setState({ error: null });
              onBack();
            }}
            className="press mt-4 w-full max-w-xs rounded-2xl bg-fire px-5 py-3.5 font-extrabold text-ink"
          >
            {t("戻る", "Go back")}
          </button>
        )}
        <button onClick={() => location.reload()} className={`press w-full max-w-xs rounded-2xl px-5 py-3.5 font-extrabold ${onBack ? "bg-white/6 text-white" : "mt-4 bg-fire text-ink"}`}>
          {t("アプリを再読み込み", "Reload the app")}
        </button>
      </div>
    );
  }
}

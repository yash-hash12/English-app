import { useT } from "../lib/i18n";
import { isIOS, isStandalone, promptInstall, usePwa } from "../lib/pwa";
import { useProgress } from "../lib/store";
import { Button, Logo, Sheet } from "./ui";

/** How to put the app on the home screen (iPhone: Safari → Share → Add to Home Screen). */
export default function InstallGuide({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { installPrompt } = usePwa();
  const words = Object.keys(useProgress().words).length;
  const ios = isIOS();

  return (
    <Sheet onClose={onClose} label={t("ホーム画面に追加", "Add to Home Screen")}>
      <div className="text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-[22px] bg-night-3 shadow-[0_0_30px_rgba(215,247,91,0.25)] ring-1 ring-fire/30">
          <Logo className="flex-col text-xl leading-none" />
        </div>
        <h2 className="mt-4 text-2xl font-black">{t("ホーム画面に追加しよう", "Add it to your home screen")}</h2>
        <p className="mt-1 text-sm text-mute">{t("アプリのように開けて、オフラインでも使えます。", "It opens like an app and works offline.")}</p>
      </div>

      {isStandalone() ? (
        <p className="mt-6 rounded-2xl bg-mint/10 px-4 py-3 text-center font-bold text-mint">{t("もう追加されています ✓", "Already on your home screen ✓")}</p>
      ) : ios ? (
        <ol className="mt-6 flex flex-col gap-3">
          <Step n={1}>
            {t("Safari で開いて、画面下の", "In Safari, tap the")} <ShareGlyph /> {t("（共有）をタップ", "Share button")}
          </Step>
          <Step n={2}>{t("「ホーム画面に追加」を選ぶ（なければ下にスクロール）", "Choose \"Add to Home Screen\" (scroll down if you don't see it)")}</Step>
          <Step n={3}>{t("右上の「追加」をタップ", "Tap \"Add\" in the top right")}</Step>
        </ol>
      ) : installPrompt ? (
        <Button className="mt-6 w-full" onClick={() => void promptInstall().then(onClose)}>
          {t("インストール", "Install")}
        </Button>
      ) : (
        <ol className="mt-6 flex flex-col gap-3">
          <Step n={1}>{t("ブラウザのメニュー（⋮）を開く", "Open the browser menu (⋮)")}</Step>
          <Step n={2}>{t("「ホーム画面に追加」または「アプリをインストール」を選ぶ", "Choose \"Add to Home screen\" or \"Install app\"")}</Step>
        </ol>
      )}

      {!isStandalone() && ios && words > 0 && (
        <div className="mt-5 rounded-2xl bg-amber/10 px-4 py-3 text-sm leading-relaxed text-amber">
          {t(
            "⚠️ iPhone では、Safari とホーム画面のアプリでデータが別になります。今ある単語は「設定 → バックアップ」で保存して、アプリで復元してください。",
            "⚠️ On iPhone, Safari and the home-screen app keep separate data. Save your words in Settings → Backup, then restore them in the app.",
          )}
        </div>
      )}
      <p className="mt-5 text-center text-xs leading-relaxed text-mute">
        {t("単語はこのスマホの中だけに保存されます。ときどきバックアップしてね。", "Your words are saved only on this phone. Back them up now and then.")}
      </p>
    </Sheet>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="glass flex items-center gap-3 rounded-2xl px-4 py-3">
      <span className="grad-fire flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-black text-ink">{n}</span>
      <span className="text-[15px] leading-snug font-bold">{children}</span>
    </li>
  );
}

function ShareGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="mx-0.5 inline h-5 w-5 align-[-4px] text-sky" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Share">
      <path d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 00-1 1v8a1 1 0 001 1h14a1 1 0 001-1v-8a1 1 0 00-1-1h-1" />
    </svg>
  );
}

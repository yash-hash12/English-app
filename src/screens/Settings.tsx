import { useRef, useState, type ReactNode } from "react";
import { useApp } from "../context";
import { BackupError, exportBackup, mergeBackup, parseBackup } from "../lib/backup";
import { useT } from "../lib/i18n";
import { isStandalone } from "../lib/pwa";
import { REMINDER_TIMES, icsUrl } from "../lib/reminder";
import { canListen, canSpeak, speak } from "../lib/speech";
import { commit, dayKey, getProgress, resetAll, saveProblem, setFlags, updateSettings, useProgress, type Progress } from "../lib/store";
import InstallGuide from "../components/InstallGuide";
import { Button, Icon, Section, Segmented, Sheet, Toggle, TopBar } from "../components/ui";
import { INPUT } from "../components/WordSheet";

const canVibrate = typeof navigator !== "undefined" && "vibrate" in navigator;

export default function Settings() {
  const { back, toast } = useApp();
  const t = useT();
  const p = useProgress();
  const s = p.settings;
  const [install, setInstall] = useState(false);
  const [restore, setRestore] = useState<Progress | null>(null);
  const [paste, setPaste] = useState(false);
  const [pasted, setPasted] = useState("");
  const [reset, setReset] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const words = Object.keys(p.words).length;

  const fileName = () => `oboe-andy-backup-${dayKey()}.json`;
  const backupFile = () => new File([exportBackup(getProgress())], fileName(), { type: "application/json" });
  const done = () => {
    setFlags({ lastBackup: Date.now() });
    toast(t("バックアップしました ✓", "Backed up ✓"));
  };

  const shareBackup = async () => {
    const file = backupFile();
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "覚えろ Andy backup" });
        done();
      } catch {
        /* cancelled */
      }
    } else downloadBackup();
  };
  const downloadBackup = () => {
    const url = URL.createObjectURL(backupFile());
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    done();
  };
  const copyBackup = async () => {
    try {
      await navigator.clipboard.writeText(exportBackup(getProgress()));
      done();
    } catch {
      toast(t("コピーできませんでした", "Couldn't copy"));
    }
  };
  const readBackup = (text: string) => {
    try {
      setRestore(parseBackup(text));
      setPaste(false);
      setPasted("");
    } catch (e) {
      toast(e instanceof BackupError && e.message === "not-ours" ? t("覚えろ Andy のバックアップではありません", "That's not a 覚えろ Andy backup") : t("読み込めませんでした", "Couldn't read that"));
    }
  };

  return (
    <div className="flex h-full flex-col">
      <TopBar title={t("設定", "Settings")} onBack={back} />
      <div className="no-scrollbar flex-1 overflow-y-auto px-5 pb-16">
        <Section title={t("言語", "Language")} className="mt-2!">
          <Segmented
            value={s.lang}
            onChange={(lang) => updateSettings({ lang })}
            options={[
              { v: "ja", label: "日本語" },
              { v: "en", label: "English" },
            ]}
          />
          <p className="mt-2 px-1 text-xs text-mute">{t("メニューの言語です。単語の意味はいつも日本語で表示されます。", "Language of the menus. Word meanings are always shown in Japanese.")}</p>
        </Section>

        <Section title={t("発音", "Voice")}>
          <Card>
            {!canSpeak() && <p className="py-2 text-sm text-rose">{t("この端末では音声が使えません。", "Speech isn't available on this device.")}</p>}
            <Toggle label={t("自動で読み上げる", "Read words aloud")} hint={t("ゲームで答えると発音が流れます", "Hear the word when you answer")} value={s.voice} onChange={(voice) => updateSettings({ voice })} disabled={!canSpeak()} />
            <Row label={t("アクセント", "Accent")}>
              <Segmented
                value={s.accent}
                onChange={(accent) => updateSettings({ accent })}
                options={[
                  { v: "us", label: "🇺🇸 US" },
                  { v: "uk", label: "🇬🇧 UK" },
                ]}
              />
            </Row>
            <Row label={t("スピード", "Speed")}>
              <Segmented
                value={s.voiceRate}
                onChange={(voiceRate) => updateSettings({ voiceRate })}
                options={[
                  { v: 0.7, label: t("ゆっくり", "Slow") },
                  { v: 0.9, label: t("ふつう", "Normal") },
                  { v: 1, label: t("速め", "Fast") },
                ]}
              />
            </Row>
            <button onClick={() => speak("Hello, Andy! Let's learn some English.", true)} disabled={!canSpeak()} className="press mt-2 mb-1 flex w-full items-center justify-center gap-2 rounded-xl bg-white/6 py-2.5 text-sm font-bold disabled:opacity-40">
              {Icon.speaker} {t("試しに聞く", "Test")}
            </button>
            {canListen() && <p className="pb-2 text-xs text-mute">{t("🎤 発音トレーニングの「言ってみる」も使えます。", "🎤 \"Say it\" in Sounds training works on this device.")}</p>}
          </Card>
        </Section>

        <Section title={t("ゲーム", "Games")}>
          <Card>
            <Toggle label={t("効果音", "Sound effects")} value={s.sound} onChange={(sound) => updateSettings({ sound })} />
            {canVibrate && <Toggle label={t("バイブ", "Vibration")} value={s.haptics} onChange={(haptics) => updateSettings({ haptics })} />}
            <Toggle label={t("発音記号を表示", "Show pronunciation symbols")} hint="/rɛzərˈveɪʃən/" value={s.showIpa} onChange={(showIpa) => updateSettings({ showIpa })} />
            <Toggle label={t("例文の日本語訳を表示", "Show Japanese under sentences")} hint={t("穴うめゲームなどのヒント", "A hint in Fill the gap and more")} value={s.jaHints} onChange={(jaHints) => updateSettings({ jaHints })} />
            <Row label={t("1日の目標（回答数）", "Daily goal (answers)")}>
              <Segmented value={s.dailyGoal} onChange={(dailyGoal) => updateSettings({ dailyGoal })} options={[10, 20, 30, 50].map((v) => ({ v, label: String(v) }))} />
            </Row>
          </Card>
        </Section>

        <Section title={t("リマインダー", "Reminder")}>
          <Card>
            <p className="pt-3 text-sm leading-relaxed text-white/85">
              {t("毎日この時間に、カレンダーの通知でお知らせします。（任意）", "Get a daily calendar alert at this time. (Optional)")}
            </p>
            <div className="flex items-center gap-3 py-3">
              <select value={s.reminderTime} onChange={(e) => updateSettings({ reminderTime: e.target.value })} className="flex-1 rounded-xl bg-white/6 px-3 py-2.5 text-base font-bold focus:outline-none" aria-label={t("時間", "Time")}>
                {REMINDER_TIMES.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
              <a href={icsUrl(s.reminderTime)} target="_blank" rel="noopener" className="press grad-fire flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-black text-ink">
                {Icon.calendar} {t("カレンダーに追加", "Add to Calendar")}
              </a>
            </div>
            <p className="pb-3 text-xs leading-relaxed text-mute">
              {t("「追加」を押すと、毎日くり返す予定が入ります。やめたいときはカレンダーアプリで予定を削除してください。", "This adds a repeating event. To stop, delete the event in your Calendar app.")}
            </p>
          </Card>
        </Section>

        <Section title={t("バックアップ", "Backup")}>
          <Card>
            <p className="pt-3 text-sm leading-relaxed text-white/85">
              {t(`単語（${words}語）や記録は、このスマホの中だけに保存されています。機種変更や削除に備えて、ときどき保存してね。`, `Your ${words} words and progress live only on this phone. Save a backup now and then.`)}
            </p>
            {saveProblem() && (
              <p className="mt-2 rounded-xl bg-rose/15 px-3 py-2 text-sm font-bold text-[#ffb3bf]" role="alert">
                {t("⚠️ 今、変更が保存できていません（空き容量不足かも）。下のボタンでバックアップを取ってください。", "⚠️ Changes aren't being saved right now (out of space?). Make a backup with the buttons below.")}
              </p>
            )}
            <p className="mt-1 text-xs text-mute">
              {t("前回：", "Last backup: ")}
              {p.lastBackup ? new Date(p.lastBackup).toLocaleDateString(s.lang === "ja" ? "ja-JP" : "en-US") : t("まだありません", "never")}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 pb-3">
              <Button className="flex items-center justify-center gap-1.5 px-2 py-3 text-sm whitespace-nowrap [&_svg]:h-5 [&_svg]:w-5 [&_svg]:shrink-0" onClick={() => void shareBackup()}>
                {Icon.share} {t("保存・送る", "Save / share")}
              </Button>
              <Button variant="ghost" className="flex items-center justify-center gap-1.5 px-2 py-3 text-sm whitespace-nowrap [&_svg]:h-5 [&_svg]:w-5 [&_svg]:shrink-0" onClick={() => void copyBackup()}>
                {Icon.copy} {t("コピー", "Copy")}
              </Button>
            </div>
            <div className="border-t border-line pt-3 pb-3">
              <div className="mb-2 text-sm font-bold">{t("復元", "Restore")}</div>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="ghost" className="flex items-center justify-center gap-1.5 px-2 py-3 text-sm whitespace-nowrap [&_svg]:h-5 [&_svg]:w-5 [&_svg]:shrink-0" onClick={() => fileRef.current?.click()}>
                  {Icon.folder} {t("ファイルから", "From a file")}
                </Button>
                <Button variant="ghost" className="flex items-center justify-center gap-1.5 px-2 py-3 text-sm whitespace-nowrap [&_svg]:h-5 [&_svg]:w-5 [&_svg]:shrink-0" onClick={() => setPaste(true)}>
                  {Icon.text} {t("貼り付け", "Paste text")}
                </Button>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json,text/plain"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void f.text().then(readBackup);
                  e.target.value = "";
                }}
              />
            </div>
          </Card>
        </Section>

        <Section title={t("アプリ", "App")}>
          <Card>
            {!isStandalone() && (
              <RowButton onClick={() => setInstall(true)}>📲 {t("ホーム画面に追加する方法", "How to add to the home screen")}</RowButton>
            )}
            <RowButton onClick={() => setReset(reset ? 0 : 1)}>🗑️ {t("すべてリセット", "Reset everything")}</RowButton>
            {reset > 0 && (
              <div className="anim-up pb-3">
                <p className="text-sm text-rose">{t("単語・記録がすべて消えます。元に戻せません。", "All words and progress will be deleted. This can't be undone.")}</p>
                <Button
                  variant="danger"
                  className="mt-2 w-full"
                  onClick={() => {
                    if (reset < 2) return setReset(2);
                    resetAll();
                    setReset(0);
                    toast(t("リセットしました", "Everything was reset"));
                  }}
                >
                  {reset < 2 ? t("リセットする", "Reset") : t("本当にリセット", "Really reset")}
                </Button>
              </div>
            )}
          </Card>
        </Section>

        <Section title={t("クレジット", "Credits")}>
          <div className="glass rounded-2xl px-4 py-3 text-xs leading-relaxed text-mute">
            <p className="font-bold text-white/85">覚えろ Andy · v{import.meta.env.VITE_BUILD_ID}</p>
            <ul className="mt-2 flex flex-col gap-1.5">
              <li>{t("日本語訳", "Japanese meanings")}: EJDict-hand (public domain)</li>
              <li>{t("英語の説明", "English definitions")}: WordNet 3.1 © Princeton University (WordNet License)</li>
              <li>{t("発音記号", "Pronunciation")}: CMU Pronouncing Dictionary (BSD)</li>
              <li>{t("例文", "Example sentences")}: Tatoeba (CC BY 2.0 FR)</li>
              <li>{t("単語リスト", "Word lists")}: NGSL / TSL, Browne, Culligan & Phillips (CC BY-SA 4.0)</li>
              <li>{t("単語の頻度", "Word frequency")}: wordfreq, Robyn Speer (CC BY-SA 4.0)</li>
              <li>{t("フォント", "Fonts")}: Nunito, M PLUS Rounded 1c (SIL Open Font License)</li>
            </ul>
          </div>
        </Section>
      </div>

      {install && <InstallGuide onClose={() => setInstall(false)} />}

      {paste && (
        <Sheet onClose={() => setPaste(false)} label={t("貼り付けて復元", "Restore from text")}>
          <h2 className="text-xl font-black">{t("バックアップを貼り付け", "Paste your backup")}</h2>
          <textarea value={pasted} onChange={(e) => setPasted(e.target.value)} rows={6} className={`${INPUT} mt-3 resize-none font-mono`} placeholder='{"app":"oboe-andy", …}' aria-label={t("バックアップ", "Backup")} />
          <Button className="mt-3 w-full" disabled={!pasted.trim()} onClick={() => readBackup(pasted)}>
            {t("読み込む", "Read")}
          </Button>
        </Sheet>
      )}

      {restore && (
        <Sheet onClose={() => setRestore(null)} label={t("復元", "Restore")}>
          <h2 className="text-xl font-black">{t("バックアップを復元", "Restore backup")}</h2>
          <p className="mt-2 text-sm text-white/85">
            {t(`バックアップには ${Object.keys(restore.words).length}語 入っています。`, `The backup has ${Object.keys(restore.words).length} words.`)}
          </p>
          <Button
            className="mt-4 w-full"
            onClick={() => {
              commit(mergeBackup(getProgress(), restore));
              setRestore(null);
              toast(t("合わせて復元しました ✓", "Merged ✓"));
            }}
          >
            {t("今の単語と合わせる（おすすめ）", "Merge with my current words (recommended)")}
          </Button>
          <Button
            variant="danger"
            className="mt-2 w-full"
            onClick={() => {
              commit(restore);
              setRestore(null);
              toast(t("復元しました ✓", "Restored ✓"));
            }}
          >
            {t("今のデータを置き換える", "Replace my current data")}
          </Button>
        </Sheet>
      )}
    </div>
  );
}

function Card({ children }: { children: ReactNode }) {
  return <div className="glass divide-y divide-line rounded-2xl px-4">{children}</div>;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="py-3">
      <div className="mb-2 text-sm font-bold">{label}</div>
      {children}
    </div>
  );
}

function RowButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} className="flex w-full items-center justify-between py-3.5 text-left font-bold">
      <span>{children}</span>
      <span className="text-mute">{Icon.chevron}</span>
    </button>
  );
}

// Writes one calendar file per reminder time (public/reminders/2000.ics …): a daily
// repeating event with an alert that opens the app. iPhone web apps can't schedule
// notifications themselves, so Andy adds this to his Calendar instead.
// Run with: npm run reminders
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const APP_URL = "https://yash-hash12.github.io/English-app/";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "public", "reminders");
mkdirSync(dir, { recursive: true });

// Same list as src/lib/reminder.ts: 06:00 to 23:30, every 30 minutes.
const TIMES = Array.from({ length: 36 }, (_, i) => {
  const m = 6 * 60 + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}${String(m % 60).padStart(2, "0")}`;
});

/** iCalendar lines are at most 75 bytes; longer ones continue on the next line after a space. */
function fold(line) {
  const out = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = Buffer.byteLength(ch);
    if (bytes + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

const esc = (s) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

const start = "20261201"; // the series starts in the past, so it shows from today on
const stamp = "20261206T000000Z";

for (const hhmm of TIMES) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Oboero Andy//Daily reminder//JA",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:oboe-andy-reminder-${hhmm}@yash-hash12.github.io`,
    `DTSTAMP:${stamp}`,
    // No time zone: "floating" time, so it rings at this time wherever the phone is.
    `DTSTART:${start}T${hhmm}00`,
    "DURATION:PT10M",
    "RRULE:FREQ=DAILY",
    `SUMMARY:${esc("覚えろ Andy ✨ 英語の時間！")}`,
    `DESCRIPTION:${esc(`ホタルを光らせよう！ 5分だけ単語ゲームをしよう。\nTime for 5 minutes of English!\n${APP_URL}`)}`,
    `URL:${APP_URL}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${esc("覚えろ Andy：英語の時間！")}`,
    "TRIGGER:PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  writeFileSync(join(dir, `${hhmm}.ics`), lines.map(fold).join("\r\n") + "\r\n");
}
console.log(`wrote ${TIMES.length} reminder files to public/reminders/`);

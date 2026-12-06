// Daily reminder via the phone's Calendar: web apps on iPhone can't schedule notifications
// by themselves, so we offer a repeating calendar event (with an alert) to add.
const BASE = import.meta.env.BASE_URL;

export const REMINDER_TIMES = Array.from({ length: 36 }, (_, i) => {
  const m = 6 * 60 + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
});

export const icsUrl = (time: string) => `${BASE}reminders/${time.replace(":", "")}.ics`;

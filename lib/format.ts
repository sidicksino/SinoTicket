import { getCurrentLanguage } from "@/i18n";

/** Chad is one hour ahead of UTC all year. Doors open in N'Djamena time wherever the phone is. */
const CHAD_OFFSET = 60 * 60 * 1000;
const locale = () => (getCurrentLanguage() === "fr" ? "fr-FR" : "en-GB");
const local = (date: string | number | Date) => new Date(new Date(date).getTime() + CHAD_OFFSET);

const formatters = new Map<string, Intl.DateTimeFormat>();
function format(date: string | number | Date, options: Intl.DateTimeFormatOptions) {
  const key = locale() + JSON.stringify(options);
  let f = formatters.get(key);
  if (!f) formatters.set(key, (f = new Intl.DateTimeFormat(locale(), { ...options, timeZone: "UTC" })));
  return f.format(local(date));
}
const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** 25 000, with a space that never breaks. */
export const number = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
export const money = (value: number) => `${number(value)}\u00A0FCFA`;
/** For narrow places such as a stub. */
export const shortMoney = (value: number) => `${number(value)}\u00A0F`;

/** Mercredi 30 décembre */
export const longDay = (date: string | number | Date) => upperFirst(format(date, { weekday: "long", day: "numeric", month: "long" }));
/** 30 déc. 2026 */
export const shortDate = (date: string | number | Date) => format(date, { day: "numeric", month: "short", year: "numeric" });
/** 3 déc., with the year only when it is not this one. */
export const recentDate = (date: string | number | Date) =>
  local(date).getUTCFullYear() === local(Date.now()).getUTCFullYear() ? format(date, { day: "numeric", month: "short" }) : shortDate(date);
const weekday = (date: string | number | Date) => upperFirst(format(date, { weekday: "short" })).replace(".", "");
export const dayNumber = (date: string | number | Date) => format(date, { day: "numeric" });
export const month = (date: string | number | Date) => upperFirst(format(date, { month: "short" })).replace(".", "");
/** Mer 30 déc, as posters and tickets have it. */
export const posterDay = (date: string | number | Date) => `${weekday(date)} ${dayNumber(date)} ${month(date)}`;
export const time = (date: string | number | Date) => format(date, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** Whole days between today and the date, counted on the calendar in Chad. */
export function daysUntil(date: string | number | Date, now = Date.now()) {
  const day = (v: number) => Math.floor((v + CHAD_OFFSET) / 86_400_000);
  return day(new Date(date).getTime()) - day(now);
}

/** 4, 7–9, 12. Seats next to each other are said as one row. */
export function seatList(numbers: number[]) {
  const rows: number[][] = [];
  for (const n of [...numbers].sort((a, b) => a - b)) {
    const row = rows[rows.length - 1];
    if (row && n === row[row.length - 1] + 1) row.push(n);
    else rows.push([n]);
  }
  return rows.map((row) => (row.length > 2 ? `${row[0]}–${row[row.length - 1]}` : row.join(", "))).join(", ");
}
/** On a stub there is room for a few letters: 7–9, or else ×6. */
export const seatsOnStub = (list: string, count: number) => (list.length > 8 ? `×${count}` : list);

/** 14:05 */
export function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

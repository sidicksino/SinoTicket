/** Dates, times and amounts. Doors open in N'Djamena time, wherever this page is opened. */
const ZONE = "Africa/Ndjamena";
const OFFSET = 60 * 60 * 1000;
export type Locale = "en" | "fr";
type Moment = string | number | Date;

const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** 25 000, with a space that never breaks. */
export const number = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
export const money = (value: number) => `${number(value)}\u00a0FCFA`;
/** For narrow places such as a stub. */
export const shortMoney = (value: number) => `${number(value)}\u00a0F`;

/** Whole days between today and the date, counted on the calendar in Chad. */
export function daysUntil(date: Moment, now = Date.now()) {
  const day = (ms: number) => Math.floor((ms + OFFSET) / 86_400_000);
  return day(new Date(date).getTime()) - day(now);
}

/** An event's moment as the two fields of a form, in N'Djamena time, and back. */
export function toFields(date: Moment) {
  const local = new Date(new Date(date).getTime() + OFFSET).toISOString();
  return { day: local.slice(0, 10), time: local.slice(11, 16) };
}
export function fromFields(day: string, time: string) {
  const at = new Date(`${day}T${time}:00+01:00`);
  return Number.isNaN(at.getTime()) ? null : at.toISOString();
}

const formatters = new Map<string, Intl.DateTimeFormat>();
function format(locale: Locale, date: Moment, options: Intl.DateTimeFormatOptions) {
  const key = locale + JSON.stringify(options);
  let f = formatters.get(key);
  if (!f) formatters.set(key, (f = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", { ...options, timeZone: ZONE })));
  return f.format(new Date(date));
}

function build(locale: Locale) {
  const short = (date: Moment, options: Intl.DateTimeFormatOptions) => upperFirst(format(locale, date, options)).replace(".", "");
  const day = (date: Moment) => format(locale, date, { day: "numeric" });
  const month = (date: Moment) => short(date, { month: "short" });
  const chartMonth = (name: string, style: "short" | "long" = "short") => {
    const at = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].indexOf(name);
    return at < 0 ? name : upperFirst(format(locale, Date.UTC(2026, at, 15), { month: style }));
  };
  return {
    day,
    month,
    /** Wed 30 Dec, as posters and tickets have it. */
    posterDay: (date: Moment) => `${short(date, { weekday: "short" })} ${day(date)} ${month(date)}`,
    /** Wednesday 30 December 2026 */
    longDay: (date: Moment) => upperFirst(format(locale, date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })),
    /** 30 Dec 2026 */
    date: (date: Moment) => format(locale, date, { day: "numeric", month: "short", year: "numeric" }),
    time: (date: Moment) => format(locale, date, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
    /** A month of the sales chart, which the server names in English: "Dec". */
    chartMonth,
    /** The same in the middle of a sentence: "in December", "en décembre". */
    inMonth: (name: string) => {
      const long = chartMonth(name, "long");
      return locale === "fr" ? long.toLowerCase() : long;
    },
    percent: (value: number) => (locale === "fr" ? `${Math.round(value)}\u00a0%` : `${Math.round(value)}%`),
    /** 1.2 M, for an axis. */
    compact: (value: number) => {
      const cut = (v: number) => String(Math.round(v * 10) / 10).replace(".", locale === "fr" ? "," : ".");
      return value >= 1e6 ? `${cut(value / 1e6)}\u00a0M` : value >= 1e3 ? `${cut(value / 1e3)}\u00a0k` : String(value);
    },
  };
}

export const formats = { en: build("en"), fr: build("fr") };
export type Formats = ReturnType<typeof build>;

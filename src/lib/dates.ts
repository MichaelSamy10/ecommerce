import type { Locale } from "@/i18n/routing";

/** "29 Dec 2026" / "29 ديسمبر 2026", with the time if asked. Cairo time and Western digits, always. */
export function formatDate(date: Date, locale: Locale, withTime = false): string {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
    timeZone: "Africa/Cairo",
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime && { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
  }).format(date);
}

/** Midnight in Cairo at the start of a day, as a moment in time (summer time included). */
function cairoMidnight(year: number, month: number, day: number): Date {
  const utc = Date.UTC(year, month - 1, day);
  const p = cairoParts(new Date(utc));
  const offset = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - utc;
  return new Date(utc - offset);
}

/** "2026-12-29" from a date field → its midnight in Cairo, or `plus` days later. Null if it isn't a date. */
export function cairoDay(text: string, plus = 0): Date | null {
  const [, y, m, d] = (/^(20\d{2})-(\d{2})-(\d{2})$/.exec(text) ?? []).map(Number);
  if (!y || new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10) !== text) return null;
  return cairoMidnight(y, m, d + plus);
}

function cairoParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Cairo", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(date);
  const get = (type: string) => Number(parts.find((x) => x.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") };
}

/** When the day, or the month, that `date` falls in began in Cairo. */
export function cairoDayStart(date: Date): Date {
  const { year, month, day } = cairoParts(date);
  return cairoMidnight(year, month, day);
}
export function cairoMonthStart(date: Date): Date {
  const { year, month } = cairoParts(date);
  return cairoMidnight(year, month, 1);
}

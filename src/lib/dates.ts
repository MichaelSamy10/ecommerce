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

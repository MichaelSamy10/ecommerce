import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "ar"],
  // English is the default (owner decision; replaces PRD A8, which said Arabic).
  defaultLocale: "en",
  // Every URL carries its language: /en/... and /ar/... (FR-003).
  localePrefix: "always",
  // Remember an explicit choice for a year (FR-001).
  localeCookie: { name: "NEXT_LOCALE", maxAge: 60 * 60 * 24 * 365 },
});

export type Locale = (typeof routing.locales)[number];

export const localeDir = (locale: Locale) => (locale === "ar" ? "rtl" : "ltr");

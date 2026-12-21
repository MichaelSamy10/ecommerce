import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";

export const siteUrl = new URL(process.env.SITE_URL ?? "http://localhost:3000");

/**
 * Canonical URL plus hreflang alternates for a page (FR-003, NFR-011).
 * `path` is the locale-free path, e.g. "" for home or "/p/linen-dress".
 */
export function alternates(locale: Locale, path: string): Metadata["alternates"] {
  return {
    canonical: `/${locale}${path}`,
    languages: {
      ar: `/ar${path}`,
      en: `/en${path}`,
      "x-default": `/en${path}`,
    },
  };
}

import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";

/**
 * The site's public address, for canonical links and emails. SITE_URL wins; on Vercel the project's
 * production address is used (e.g. https://daily-wear.vercel.app); locally, localhost.
 */
export const siteUrl = new URL(
  process.env.SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
);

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

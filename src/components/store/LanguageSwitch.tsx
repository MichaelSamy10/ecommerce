"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

type Props = { variant: "short" | "long"; className?: string };

/**
 * عربي / English (S-01, FR-001). Reloads the same page in the other language, keeping the
 * query string, and saves the choice in the NEXT_LOCALE cookie for a year. The page's address isn't
 * known while it is prerendered: until it is, the link leads to the home page in the other language.
 */
export function LanguageSwitch(props: Props) {
  return (
    <Suspense fallback={<SwitchLink {...props} pathname="/" />}>
      <SwitchLinkWithQuery {...props} />
    </Suspense>
  );
}

function SwitchLinkWithQuery(props: Props) {
  const query = Object.fromEntries(useSearchParams().entries());
  return <SwitchLink {...props} pathname={usePathname()} query={query} />;
}

function SwitchLink({ variant, className = "", pathname, query }: Props & { pathname: string; query?: Record<string, string> }) {
  const t = useTranslations("header");
  const other: Locale = useLocale() === "ar" ? "en" : "ar";

  return (
    <Link
      href={{ pathname, query }}
      locale={other}
      lang={other}
      hrefLang={other}
      aria-label={t("switchLanguageLabel")}
      className={`inline-flex h-11 min-w-11 items-center justify-center px-2.5 font-semibold text-ink no-underline hover:text-accent ${className}`}
    >
      {variant === "short" ? t("switchLanguageShort") : t("switchLanguage")}
    </Link>
  );
}

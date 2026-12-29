"use client";

import { useId, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { routes } from "@/lib/routes";
import { Icon } from "@/components/ui/Icon";

type Props = {
  /** pill style for the desktop header; boxed for the mobile panel and error page */
  variant?: "pill" | "box";
  autoFocus?: boolean;
  defaultValue?: string;
  className?: string;
};

/**
 * Header search (S-01, J-03). An empty search does nothing; a 1-character search shows a
 * hint and does not run (FR-006).
 */
export function SearchForm({ variant = "pill", autoFocus, defaultValue = "", className = "" }: Props) {
  const t = useTranslations("search");
  const router = useRouter();
  const locale = useLocale();
  const [value, setValue] = useState(defaultValue);
  const [tooShort, setTooShort] = useState(false);
  const id = useId();
  const hintId = `${id}-hint`;

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // From the field itself: what is typed before the page is ready isn't in `value` yet.
    const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
    if (q.length === 0) return;
    if (q.length < 2) {
      setTooShort(true);
      return;
    }
    router.push({ pathname: routes.search, query: { q } });
  }

  const shape =
    variant === "pill"
      ? "h-[46px] rounded-full bg-ground text-[15px]"
      : "h-12 rounded-control bg-surface text-[15px]";

  return (
    // The action is used only when Enter is pressed before the page is ready.
    <form role="search" action={`/${locale}${routes.search}`} onSubmit={onSubmit} className={`relative ${className}`} noValidate>
      <label htmlFor={id} className="sr-only">
        {t("label")}
      </label>
      <Icon
        name="search"
        size={20}
        className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-muted"
      />
      <input
        id={id}
        type="search"
        name="q"
        value={value}
        autoFocus={autoFocus}
        autoComplete="off"
        enterKeyHint="search"
        placeholder={t("placeholder")}
        aria-describedby={tooShort ? hintId : undefined}
        aria-invalid={tooShort || undefined}
        onChange={(e) => {
          setValue(e.target.value);
          if (tooShort && e.target.value.trim().length >= 2) setTooShort(false);
        }}
        className={`w-full border border-field ps-11 pe-4 text-ink placeholder:text-muted ${shape}`}
      />
      <p id={hintId} aria-live="polite" className="text-[13px] text-sale empty:hidden">
        {tooShort ? <span className="mt-1.5 block">{t("tooShort")}</span> : null}
      </p>
    </form>
  );
}

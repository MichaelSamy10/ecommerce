"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

/** Loads the page's data again. */
export function RetryButton() {
  const t = useTranslations("errors");
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <button type="button" disabled={busy} onClick={() => start(() => router.refresh())} className="min-h-11 self-start border-0 bg-transparent p-0 text-sm font-semibold text-accent hover:text-accent-hover">
      {t("retry")}
    </button>
  );
}

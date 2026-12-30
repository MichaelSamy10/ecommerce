"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";

/** A page of the panel that failed: say so, with Retry. The menu stays. */
export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("errors");
  useEffect(() => console.error(error), [error]);
  return (
    <div className="flex flex-col items-start gap-4 rounded-card bg-surface p-6">
      <h1 className="m-0 font-heading text-xl font-semibold">{t("serverTitle")}</h1>
      <button type="button" onClick={() => retry()} className="h-11 rounded-control border-0 bg-ink px-5 text-[15px] font-semibold text-white hover:bg-ink-soft">
        {t("retry")}
      </button>
    </div>
  );
}

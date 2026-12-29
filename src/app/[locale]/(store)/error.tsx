"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/Icon";
import { StatusPage } from "@/components/store/StatusPage";

/** Server error (S-24, FR-036): "Something went wrong on our side" with Retry. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("errors");
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;

  useEffect(() => {
    // Server errors are logged on the server with this digest; log client-side ones here.
    console.error(error);
  }, [error]);

  return (
    <StatusPage
      code="500"
      title={t("serverTitle")}
      text={t("serverText")}
      footnote={digest ? t("reference", { digest }) : undefined}
      action={
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex h-[52px] items-center justify-center gap-2 rounded-control border-0 bg-ink px-7 text-base font-semibold text-white hover:bg-ink-soft"
        >
          <Icon name="refresh" size={20} />
          {t("retry")}
        </button>
      }
    />
  );
}

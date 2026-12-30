"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { checkTrack } from "@/lib/track";
import { trackOrder } from "@/server/track-actions";
import { Field } from "@/components/ui/Field";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { useFields } from "@/components/ui/useFields";

/** Find an order by number and mobile (S-12, FR-022). */
export function TrackForm() {
  const t = useTranslations("track");
  const tc = useTranslations("checkout");
  const ts = useTranslations("signIn");
  const router = useRouter();
  const { formRef, field, values, show } = useFields(["number", "mobile"] as const);
  const [problem, setProblem] = useState<string | null>(null);
  const [finding, startFinding] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (finding) return;
    setProblem(null);
    const check = checkTrack(values());
    if (!check.ok) return show(check.errors);
    show({});
    startFinding(async () => {
      try {
        const result = await trackOrder(values());
        if (result.status === "found") router.push(result.href);
        else if (result.status === "invalid") show(result.errors);
        else setProblem(result.status === "paused" ? ts("paused", { minutes: result.minutes }) : t("notFound"));
      } catch {
        setProblem(t("failed"));
      }
    });
  }

  return (
    <form ref={formRef} method="post" onSubmit={onSubmit} noValidate className="flex flex-col gap-3.5 rounded-card bg-surface p-4 lg:p-6">
      <Field label={t("number")} hint={t("numberHint")} inputMode="numeric" dir="ltr" placeholder="100245" autoComplete="off" {...field("number")} />
      <Field label={tc("mobile")} hint={t("mobileHint")} type="tel" inputMode="tel" dir="ltr" placeholder="01xxxxxxxxx" autoComplete="tel-national" {...field("mobile")} />
      <div role="alert" className="text-sm font-semibold text-sale empty:hidden">
        {problem}
      </div>
      <SubmitButton busy={finding}>{finding ? t("finding") : t("find")}</SubmitButton>
    </form>
  );
}

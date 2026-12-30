"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { formatAmount } from "@/lib/money";
import { checkPayments } from "@/lib/settings-form";
import { savePayments } from "@/server/admin/settings-actions";
import { Field } from "@/components/ui/Field";
import { showToast } from "@/components/ui/Toast";
import { panel } from "../styles";
import { useAdminAction } from "../useAdminAction";
import { useUnsaved } from "../useUnsaved";
import { SaveBar, Toggle } from "./SaveBar";

type Props = { codEnabled: boolean; codLimit: number; cardEnabled: boolean; cardReady: boolean };

/** Payments tab (S-35, FR-014): cash on delivery and its limit, card. At least one stays on. */
export function PaymentsForm({ codEnabled, codLimit, cardEnabled, cardReady }: Props) {
  const t = useTranslations("admin.settings");
  const [form, setForm] = useState({ codEnabled, codLimit: formatAmount(codLimit).replace(/,/g, ""), cardEnabled });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const unsaved = useUnsaved(dirty);
  const { busy, problem, run } = useAdminAction();
  const set = (patch: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors({});
    setDirty(true);
  };

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const checked = checkPayments(form);
    if (!checked.ok) return setErrors(checked.errors);
    run(
      () => savePayments(form),
      () => {
        setDirty(false);
        showToast(t("saved"));
      },
      (refused) => refused.errors && setErrors(refused.errors),
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <section className={`${panel} max-w-[640px]`}>
        <Toggle label={t("cod")} hint={t("codHint")} checked={form.codEnabled} onChange={(on) => set({ codEnabled: on })} />
        <div className="max-w-[280px] ps-8">
          <Field
            label={t("codLimit")}
            hint={t("codLimitHint")}
            inputMode="decimal"
            dir="ltr"
            value={form.codLimit}
            disabled={!form.codEnabled}
            onChange={(e) => set({ codLimit: e.target.value })}
            error={errors.codLimit && t(`errors.${errors.codLimit as "codLimit"}`)}
          />
        </div>
        <Toggle label={t("card")} hint={t("cardHint")} checked={form.cardEnabled} onChange={(on) => set({ cardEnabled: on })} />
        {form.cardEnabled && !cardReady && <p className="m-0 rounded-control bg-warn-soft p-3 text-sm text-warn-ink">{t("cardNotReady")}</p>}
      </section>
      <SaveBar busy={busy} problem={errors.methods ? t("errors.methods") : problem} />
      {unsaved}
    </form>
  );
}

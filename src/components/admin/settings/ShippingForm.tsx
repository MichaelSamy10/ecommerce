"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { formatAmount } from "@/lib/money";
import { checkShipping } from "@/lib/settings-form";
import { saveShipping } from "@/server/admin/settings-actions";
import { controlClass } from "@/components/ui/Field";
import { showToast } from "@/components/ui/Toast";
import { Table } from "../Table";
import { useAdminAction } from "../useAdminAction";
import { useUnsaved } from "../useUnsaved";
import { SaveBar } from "./SaveBar";

type Zone = { code: string; name: { ar: string; en: string }; fee: number; active: boolean };

/** Shipping tab (S-35, FR-013): the fee and delivery on or off for each of the 27 governorates. */
export function ShippingForm({ zones, locale }: { zones: Zone[]; locale: Locale }) {
  const t = useTranslations("admin.settings");
  const [rows, setRows] = useState(() => zones.map((z) => ({ code: z.code, fee: formatAmount(z.fee).replace(/,/g, ""), active: z.active })));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const unsaved = useUnsaved(dirty);
  const { busy, problem, run } = useAdminAction();

  const change = (code: string, patch: Partial<{ fee: string; active: boolean }>) => {
    setRows((all) => all.map((r) => (r.code === code ? { ...r, ...patch } : r)));
    setErrors((all) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== code && k !== "_all")));
    setDirty(true);
  };

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const checked = checkShipping(rows);
    if (!checked.ok) return setErrors(checked.errors as Record<string, string>);
    run(
      () => saveShipping(rows),
      () => {
        setDirty(false);
        showToast(t("saved"));
      },
      (refused) => refused.errors && setErrors(refused.errors),
    );
  }

  const nameOf = (code: string) => zones.find((z) => z.code === code)!.name[locale];
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <p className="m-0 text-[15px] text-ink-soft">{t("shippingIntro")}</p>
      <Table label={t("tabs.shipping")} head={[t("governorate"), t("fee"), t("delivery")]}>
        {rows.map((r) => {
          const error = errors[r.code];
          return (
            <tr key={r.code} className={r.active ? "" : "text-muted"}>
              <td className="font-semibold">{nameOf(r.code)}</td>
              <td>
                <input
                  aria-label={t("feeFor", { governorate: nameOf(r.code) })}
                  aria-invalid={error ? true : undefined}
                  inputMode="decimal"
                  dir="ltr"
                  value={r.fee}
                  onChange={(e) => change(r.code, { fee: e.target.value })}
                  className={`${controlClass(error)} h-10 max-w-[140px]`}
                />
                {error && <span className="mt-1 block text-[13px] font-semibold text-sale">{t(`errors.${error as "fee"}`)}</span>}
              </td>
              <td>
                <label className="flex min-h-10 cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    aria-label={t("deliverTo", { governorate: nameOf(r.code) })}
                    checked={r.active}
                    onChange={(e) => change(r.code, { active: e.target.checked })}
                    className="h-5 w-5 accent-accent"
                  />
                  <span aria-hidden="true">{r.active ? t("delivery") : t("off")}</span>
                </label>
              </td>
            </tr>
          );
        })}
      </Table>
      <SaveBar busy={busy} problem={errors._all ? t(`errors.${errors._all as "noDelivery"}`) : Object.keys(errors).length ? null : problem} />
      {unsaved}
    </form>
  );
}

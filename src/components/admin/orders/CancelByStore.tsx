"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { STORE_CANCEL_REASONS } from "@/lib/cancel";
import { cancelByStore } from "@/server/admin/order-actions";
import { Dialog } from "@/components/ui/Dialog";
import { Select } from "@/components/ui/Select";
import { TextArea } from "@/components/ui/TextArea";
import { showToast } from "@/components/ui/Toast";
import { lightButton, redButton } from "../styles";
import { useAdminAction } from "../useAdminAction";

/** "Cancel order" by the store, with a reason (S-32). */
export function CancelByStore({ number, paidByCard }: { number: number; paidByCard: boolean }) {
  const t = useTranslations("admin.order");
  const tr = useTranslations("cancelReasons");
  const te = useTranslations("checkout.errors");
  const [open, setOpen] = useState(false);
  const [missing, setMissing] = useState(false);
  const { busy, problem, run, clear } = useAdminAction();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const reason = String(form.get("reason") ?? "");
    setMissing(!reason);
    if (!reason) return;
    run(
      () => cancelByStore({ number, reason, note: String(form.get("note") ?? "") }),
      ({ refund }) => {
        setOpen(false);
        showToast(t(refund === "refunded" ? "cancelledRefunded" : refund === "none" ? "cancelled" : "cancelledNotRefunded"));
      },
    );
  }

  return (
    <>
      <button
        type="button"
        className="h-12 cursor-pointer self-start rounded-control border border-field bg-surface px-6 text-[15px] font-semibold text-sale hover:border-sale"
        onClick={() => {
          setMissing(false);
          clear();
          setOpen(true);
        }}
      >
        {t("cancel")}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t("cancelTitle")}>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <p className="m-0 text-[15px] leading-relaxed">{t(paidByCard ? "cancelTextCard" : "cancelText")}</p>
          <Select name="reason" label={t("cancelReason")} defaultValue="" error={missing && te("required")} onChange={() => setMissing(false)}>
            <option value="" disabled>
              {t("choose")}
            </option>
            {STORE_CANCEL_REASONS.map((r) => (
              <option key={r} value={r}>
                {tr(r)}
              </option>
            ))}
          </Select>
          <TextArea name="note" label={t("noteLabel")} optionalLabel={t("noteHidden")} maxLength={500} rows={2} />
          <div role="alert" className="text-sm font-semibold text-sale empty:hidden">
            {problem}
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button type="submit" disabled={busy} className={redButton}>
              {t("cancelConfirm")}
            </button>
            <button type="button" className={lightButton} onClick={() => setOpen(false)}>
              {t("keep")}
            </button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

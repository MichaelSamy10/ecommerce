"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { CUSTOMER_CANCEL_REASONS } from "@/lib/cancel";
import { cancelMyOrder } from "@/server/order-actions";
import { Dialog } from "@/components/ui/Dialog";
import { Select } from "@/components/ui/Select";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { showToast } from "@/components/ui/Toast";

/** "Cancel order" with its reason and confirmation (S-20, FR-023). */
export function CancelOrder({ token, paidByCard }: { token: string; paidByCard: boolean }) {
  const t = useTranslations("cancelOrder");
  const tr = useTranslations("cancelReasons");
  const te = useTranslations("checkout.errors");
  const [open, setOpen] = useState(false);
  const [missing, setMissing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const reason = String(new FormData(e.currentTarget).get("reason") ?? "");
    setMissing(!reason);
    setProblem(null);
    if (!reason) return;
    start(async () => {
      try {
        const result = await cancelMyOrder(token, reason);
        setOpen(false);
        showToast(t(result === "cancelled" ? "done" : "late"));
      } catch {
        setProblem(t("failed"));
      }
    });
  }

  return (
    <>
      <button
        type="button"
        className="h-12 cursor-pointer self-start rounded-control border border-field bg-surface px-6 text-[15px] font-semibold text-sale hover:border-sale"
        onClick={() => {
          setMissing(false);
          setProblem(null);
          setOpen(true);
        }}
      >
        {t("button")}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t("title")}>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <p className="m-0 text-[15px] leading-relaxed">{t(paidByCard ? "textCard" : "text")}</p>
          <Select name="reason" label={t("reason")} defaultValue="" error={missing && te("required")} onChange={() => setMissing(false)}>
            <option value="" disabled>
              {t("choose")}
            </option>
            {CUSTOMER_CANCEL_REASONS.map((r) => (
              <option key={r} value={r}>
                {tr(r)}
              </option>
            ))}
          </Select>
          <div role="alert" className="text-sm font-semibold text-sale empty:hidden">
            {problem}
          </div>
          <div className="flex flex-wrap gap-2.5">
            <SubmitButton busy={busy} className="bg-sale hover:bg-warn-ink">
              {busy ? t("sending") : t("confirm")}
            </SubmitButton>
            <button
              type="button"
              className="h-[52px] cursor-pointer rounded-control border border-field bg-surface px-6 text-base font-semibold text-ink hover:border-ink"
              onClick={() => setOpen(false)}
            >
              {t("keep")}
            </button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

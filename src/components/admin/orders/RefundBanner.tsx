"use client";

import { useTranslations } from "next-intl";
import { answerUnclearRefund, retryRefund } from "@/server/admin/order-actions";
import { showToast } from "@/components/ui/Toast";
import { darkButton, lightButton, textButton } from "../styles";
import { useAdminAction } from "../useAdminAction";

type Props = { number: number; state: "needed" | "unclear"; /** the refund to settle, when it is unclear */ refundId?: number; /** formatted */ amount: string };

/**
 * Card money that still has to go back (S-32): with Retry, or, when Paymob gave no clear answer,
 * a question to settle in its dashboard first, so the shopper is never refunded twice.
 */
export function RefundBanner({ number, state, refundId, amount }: Props) {
  const t = useTranslations("admin.refund");
  const { busy, problem, run } = useAdminAction();
  const answer = (refunded: boolean) =>
    run(
      () => answerUnclearRefund(refundId!, refunded),
      () => refunded && showToast(t("done")),
    );
  const send = (byHand: boolean) =>
    run(
      () => retryRefund(number, byHand),
      () => showToast(t("done")),
    );
  return (
    <section aria-label={t("title")} className="flex flex-col items-start gap-3 rounded-card bg-warn-soft p-4 text-[15px] leading-relaxed text-warn-ink lg:p-5">
      <strong>{t(`${state}Title`, { amount })}</strong>
      <p className="m-0">{t(`${state}Text`)}</p>
      {problem && (
        <p role="alert" className="m-0 font-semibold text-sale">
          {problem}
        </p>
      )}
      <div className="flex flex-wrap gap-2.5">
        {state === "needed" ? (
          <>
            <button type="button" disabled={busy} className={darkButton} onClick={() => send(false)}>
              {t("retry")}
            </button>
            <button type="button" disabled={busy} className={textButton} onClick={() => send(true)}>
              {t("byHand")}
            </button>
          </>
        ) : (
          <>
            <button type="button" disabled={busy} className={darkButton} onClick={() => answer(true)}>
              {t("yes")}
            </button>
            <button type="button" disabled={busy} className={lightButton} onClick={() => answer(false)}>
              {t("no")}
            </button>
          </>
        )}
      </div>
    </section>
  );
}

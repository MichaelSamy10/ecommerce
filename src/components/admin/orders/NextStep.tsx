"use client";

import { useTranslations } from "next-intl";
import { collectCash, moveOrder } from "@/server/admin/order-actions";
import { Field } from "@/components/ui/Field";
import { showToast } from "@/components/ui/Toast";
import { darkButton } from "../styles";
import { useAdminAction } from "../useAdminAction";

type Props = { number: number; step: "confirmed" | "shipped" | "delivered" | "cash"; cod: boolean; /** the cash to collect, formatted */ amount: string };

/** The one thing to do next with an order (S-32, FR-030). No other status is offered. */
export function NextStep({ number, step, cod, amount }: Props) {
  const t = useTranslations("admin.order");
  const { busy, problem, run, clear } = useAdminAction();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const tracking = String(new FormData(e.currentTarget).get("tracking") ?? "");
    run(
      () => (step === "cash" ? collectCash(number) : moveOrder({ number, to: step, tracking })),
      () => showToast(t(`done.${step}`)),
    );
  }

  const hint = step === "confirmed" ? (cod ? t("hint.confirmCod") : t("hint.confirmCard")) : step === "delivered" && cod ? t("hint.collect", { amount }) : step === "cash" ? t("hint.cash", { amount }) : null;
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col items-start gap-3">
      {hint && <p className="m-0 text-[15px] text-ink-soft">{hint}</p>}
      {step === "shipped" && (
        <div className="w-full max-w-[360px]">
          <Field label={t("tracking")} name="tracking" dir="ltr" autoComplete="off" maxLength={60} onChange={clear} error={problem} />
        </div>
      )}
      {problem && step !== "shipped" && (
        <p role="alert" className="m-0 text-sm font-semibold text-sale">
          {problem}
        </p>
      )}
      <button type="submit" disabled={busy} className={darkButton}>
        {t(`step.${step}`)}
      </button>
    </form>
  );
}

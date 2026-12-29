import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

/** "1 · Delivery  2 · Payment and review" bar (S-08, S-09). */
export function CheckoutSteps({ current }: { current: 1 | 2 }) {
  const t = useTranslations("checkout");
  const steps = [t("stepDelivery"), t("stepReview")];
  return (
    <ol aria-label={t("steps")} className="m-0 flex list-none gap-2 p-0 pb-4 text-[13px] font-semibold lg:pb-6 lg:text-sm">
      {steps.map((label, i) => {
        const done = i + 1 <= current;
        return (
          <li key={label} className="flex flex-1 flex-col gap-1.5" aria-current={i + 1 === current ? "step" : undefined}>
            <span className={`h-1 rounded-sm ${done ? "bg-accent" : "bg-field"}`} />
            <span className={done ? "text-accent" : "text-muted"}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Page frame shared by both steps: title and steps, then the step's content beside its summary. */
export function CheckoutFrame({ step, children }: { step: 1 | 2; children: ReactNode }) {
  const t = useTranslations("checkout");
  return (
    <div className="mx-auto max-w-page px-4 pb-12 pt-4 lg:px-6 lg:pb-16 lg:pt-8">
      <h1 className="m-0 pb-3 font-heading text-xl font-semibold lg:pb-4 lg:text-[28px]">{t("title")}</h1>
      <CheckoutSteps current={step} />
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-10">{children}</div>
    </div>
  );
}

/** Subtotal, delivery and total, with the step's button below (S-08, S-09). */
export function SummaryBox({ rows, total, children }: { rows: ReactNode; total: ReactNode; children?: ReactNode }) {
  const t = useTranslations("checkout");
  return (
    <section
      aria-label={t("summary")}
      className="flex flex-col gap-2.5 border-t border-line bg-surface px-5 pb-6 pt-[18px] max-lg:-mx-4 lg:sticky lg:top-6 lg:w-[380px] lg:flex-none lg:rounded-card lg:border lg:p-6"
    >
      <h2 className="m-0 hidden font-heading text-lg font-semibold lg:mb-1 lg:block">{t("summary")}</h2>
      {rows}
      <div className="flex justify-between gap-4 border-t border-line pt-2 text-[17px] font-semibold">
        <span>{t("total")}</span>
        <span data-testid="checkout-total">{total}</span>
      </div>
      {children}
    </section>
  );
}

export function SummaryRow({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-muted">{label}</span>
      <span>{value}</span>
    </div>
  );
}

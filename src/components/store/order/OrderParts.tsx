import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { formatDate } from "@/lib/dates";
import type { OrderStatus, OrderSummary } from "@/server/orders";
import { Photo } from "@/components/ui/Photo";
import { useFormatPrice } from "@/components/ui/Price";

// Parts of an order shown on the confirmation page (S-11) and the order page (S-20).

/** A white card with a heading. */
export function OrderCard({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2.5 rounded-card bg-surface px-4 py-[18px] text-sm lg:px-6">
      <h2 id={id} className="m-0 text-[15px] font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

const STEPS = ["placed", "confirmed", "shipped", "delivered"] as const;

/** Placed → Confirmed → Shipped → Delivered, or Cancelled. With `dates`, when each was reached. */
export function OrderTimeline({ order, dates = false }: { order: OrderSummary; dates?: boolean }) {
  const t = useTranslations("confirmation");
  const locale = useLocale() as Locale;
  const money = useFormatPrice();
  const reached = STEPS.indexOf(order.status as (typeof STEPS)[number]);

  if (order.status === "cancelled") {
    return (
      <>
        <p className="m-0 font-semibold text-sale">{t("cancelled")}</p>
        {order.paymentStatus === "paid" && <p className="m-0 text-ink-soft">{t(order.cancelReason?.startsWith("payment_") || order.cancelReason === "replaced" ? "paidAfterCancel" : "refundSoon")}</p>}
        {order.paymentStatus === "refunded" && <p className="m-0 text-ink-soft">{t.rich("refunded", { amount: () => money(order.total) })}</p>}
      </>
    );
  }
  if (order.status === "payment_pending") return <p className="m-0 font-semibold text-accent">{t("paymentPending")}</p>;
  return (
    <ol className="m-0 grid list-none grid-cols-4 gap-1 p-0 text-center text-xs">
      {STEPS.map((s, i) => (
        <li key={s} className="flex flex-col items-center gap-1.5" aria-current={i === reached ? "step" : undefined}>
          <span className={`h-1 w-full rounded-sm ${i <= reached ? "bg-accent" : "bg-field"}`} />
          <span className={i <= reached ? "font-semibold text-accent" : "text-muted"}>{t(s)}</span>
          {dates && order.reachedAt[s] && <span className="text-muted">{formatDate(order.reachedAt[s], locale)}</span>}
        </li>
      ))}
    </ol>
  );
}

/** Items, delivery fee and total. */
export function OrderTotals({ order, photos = false }: { order: OrderSummary; photos?: boolean }) {
  const t = useTranslations("confirmation");
  const locale = useLocale() as Locale;
  const money = useFormatPrice();
  return (
    <>
      {order.items.map((i, k) => (
        <div key={k} className="flex items-center justify-between gap-4">
          <span className="flex min-w-0 items-center gap-3 text-muted">
            {photos && i.image && <Photo src={i.image} alt="" width={48} height={64} className="h-16 w-12 flex-none rounded-lg bg-sand object-cover" />}
            <span className="min-w-0">
              {t("itemLine", { name: i.name[locale], colour: i.colour[locale], size: i.size })}
              {i.quantity > 1 && <> {t("quantity", { quantity: i.quantity })}</>}
            </span>
          </span>
          <span className="whitespace-nowrap">{money(i.unitPrice * i.quantity)}</span>
        </div>
      ))}
      <div className="flex justify-between gap-4">
        <span className="text-muted">{t("delivery", { governorate: order.address.governorate[locale] })}</span>
        <span className="whitespace-nowrap">{money(order.shippingFee)}</span>
      </div>
      <div className="flex justify-between gap-4 border-t border-line pt-2.5 text-base font-semibold">
        <span>{order.paymentMethod === "cod" ? t("totalCod") : order.paymentStatus === "paid" && order.status !== "cancelled" ? t("paidByCard") : t("totalCard")}</span>
        <span className="whitespace-nowrap">{money(order.total)}</span>
      </div>
    </>
  );
}

export function OrderAddress({ order, lines }: { order: OrderSummary; lines: string[] }) {
  return (
    <p className="m-0 break-words leading-[1.7] text-ink-soft">
      {order.contactName} · <span dir="ltr">{order.mobile}</span>
      {lines.map((line) => (
        <span key={line}>
          <br />
          {line}
        </span>
      ))}
    </p>
  );
}

const TONE: Record<OrderStatus, string> = {
  payment_pending: "bg-warn-soft text-warn-ink",
  placed: "bg-accent-soft text-accent",
  confirmed: "bg-accent-soft text-accent",
  shipped: "bg-accent-soft text-accent",
  delivered: "bg-accent text-white",
  cancelled: "bg-line-soft text-ink-soft",
};

/** The status as a small label, e.g. in lists. */
export function StatusChip({ status }: { status: OrderStatus }) {
  const t = useTranslations("confirmation");
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${TONE[status]}`}>
      {t(status === "payment_pending" ? "paymentPending" : status)}
    </span>
  );
}

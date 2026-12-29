import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatDate } from "@/lib/dates";
import { routes } from "@/lib/routes";
import type { OrderSummary } from "@/server/orders";
import { useFormatPrice } from "@/components/ui/Price";
import { OrderCard } from "./OrderParts";

/** Returns of a delivered order (S-20, J-14): each request with its status, and "Return items" or why not. */
export function OrderReturns({ order, token }: { order: OrderSummary; token: string }) {
  const t = useTranslations("orderReturns");
  const tr = useTranslations("returnReasons");
  const tc = useTranslations("confirmation");
  const locale = useLocale() as Locale;
  const money = useFormatPrice();
  const w = order.returnWindow;
  if (!w) return null;

  return (
    <OrderCard id="order-returns" title={t("title")}>
      {order.returns.map((r) => (
        <div key={r.id} className="flex flex-col gap-1.5 border-b border-line pb-3 last:border-0 last:pb-0" data-testid="return">
          <strong className={`font-semibold ${r.status === "rejected" ? "text-sale" : "text-accent"}`}>{t(`status.${r.status}`)}</strong>
          <span className="text-muted">
            {formatDate(r.createdAt, locale)} · {tr(r.reason)}
          </span>
          {r.items.map((i, k) => (
            <span key={k}>
              {tc("itemLine", { name: i.name[locale], colour: i.colour[locale], size: i.size })}
              {i.quantity > 1 && <> {tc("quantity", { quantity: i.quantity })}</>}
            </span>
          ))}
          <span className="leading-relaxed text-ink-soft">{t(`next.${r.status}`, { amount: money(r.refundAmount) })}</span>
          {r.note && (
            <span className="break-words leading-relaxed">
              <strong className="font-semibold">{t("note")}</strong> {r.note}
            </span>
          )}
        </div>
      ))}
      {w.state === "open" ? (
        <>
          <p className="m-0 text-ink-soft">{t("until", { date: formatDate(w.until, locale) })}</p>
          <Link href={routes.returnItems(token)} className="inline-flex h-12 items-center self-start rounded-control border border-field px-6 text-[15px] font-semibold text-ink hover:border-ink">
            {t("button")}
          </Link>
        </>
      ) : w.state === "ended" ? (
        <p className="m-0 text-ink-soft">{t("ended", { date: formatDate(w.on, locale) })}</p>
      ) : w.state === "finalSale" ? (
        <p className="m-0 text-ink-soft">{t("finalSale")}</p>
      ) : null}
    </OrderCard>
  );
}

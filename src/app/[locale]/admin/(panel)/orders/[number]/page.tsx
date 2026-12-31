import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/dates";
import { formatAmount } from "@/lib/money";
import { routes } from "@/lib/routes";
import { customerOfOrder } from "@/server/admin/customers";
import { getAdminOrder } from "@/server/admin/order-detail";
import { returnsOfOrder } from "@/server/admin/returns";
import { getAdminLocale, requireAdmin } from "@/server/admin/session";
import { orderAddressLines } from "@/server/orders";
import { BackLink } from "@/components/admin/BackLink";
import { CancelByStore } from "@/components/admin/orders/CancelByStore";
import { NextStep } from "@/components/admin/orders/NextStep";
import { NoteForm } from "@/components/admin/orders/NoteForm";
import { RefundBanner } from "@/components/admin/orders/RefundBanner";
import { ReturnChip } from "@/components/admin/returns/ReturnChip";
import { PageHead } from "@/components/admin/PageHead";
import { lightButton } from "@/components/admin/styles";
import { Empty } from "@/components/admin/Table";
import { OrderCard, OrderTotals, StatusChip } from "@/components/store/order/OrderParts";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.orders");
  return { title: t("title") };
}

/** One order (S-32, J-20): its next step, items, customer, payment, notes and history. */
export default function OrderPage({ params }: PageProps<"/[locale]/admin/orders/[number]">) {
  return (
    <Suspense fallback={<div className="h-[600px] animate-pulse rounded-card bg-surface" />}>
      <Order params={params} />
    </Suspense>
  );
}

async function Order({ params }: { params: Promise<{ number: string }> }) {
  const { number: typed } = await params;
  const number = /^\d{1,9}$/.test(typed) ? Number(typed) : 0;
  await requireAdmin(number ? routes.admin.order(number) : routes.admin.orders());
  const [found, returns, t, to, tc, tr, tm, tret, locale] = await Promise.all([
    getAdminOrder(number),
    returnsOfOrder(number),
    getTranslations("admin.order"),
    getTranslations("admin.orders"),
    getTranslations("confirmation"),
    getTranslations("cancelReasons"),
    getTranslations("money"),
    getTranslations("admin.returns"),
    getAdminLocale(),
  ]);
  const back = <BackLink href={routes.admin.orders()}>{to("title")}</BackLink>;
  if (!found) {
    return (
      <>
        {back}
        <Empty>{t("notFound")}</Empty>
      </>
    );
  }
  const { order, next, canCancel, codCollected, refund } = found;
  const money = (n: number) => tm("amount", { amount: formatAmount(n) });
  const cod = order.paymentMethod === "cod";
  const step = next ?? (order.status === "delivered" && cod && !codCollected ? "cash" : null);
  const reason = order.status === "cancelled" ? order.cancelReason : null;

  return (
    <>
      {back}
      <PageHead
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span>
              {t("title")} <span dir="ltr">#{order.number}</span>
            </span>
            <StatusChip status={order.status} />
          </span>
        }
        action={
          <Link href={routes.admin.slip(order.number)} className={`${lightButton} no-underline hover:text-ink`}>
            {t("slip")}
          </Link>
        }
      />
      {refund && <RefundBanner key={refund.state} number={order.number} state={refund.state} refundId={refund.state === "unclear" ? refund.id : undefined} amount={money(refund.amount)} />}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-4">
          {(step || canCancel) && (
            <OrderCard id="next" title={t("next")}>
              {step && <NextStep key={step} number={order.number} step={step} cod={cod} amount={money(order.total)} />}
              {canCancel && <CancelByStore number={order.number} paidByCard={order.paymentStatus === "paid"} />}
            </OrderCard>
          )}
          <OrderCard id="items" title={t("items")}>
            <OrderTotals order={order} photos />
          </OrderCard>
          {returns.length > 0 && (
            <OrderCard id="returns" title={tret("title")}>
              <ul className="m-0 flex list-none flex-col p-0">
                {returns.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft py-2.5 first:border-t-0 first:pt-0">
                    <span className="flex flex-col">
                      <Link href={routes.admin.return(r.id)} className="font-semibold">
                        <span dir="ltr">R-{r.id}</span>
                      </Link>
                      <span className="text-[13px] text-muted">
                        {formatDate(r.createdAt, locale, true)} · {tret("units", { count: r.units })}
                      </span>
                    </span>
                    <ReturnChip status={r.status} />
                  </li>
                ))}
              </ul>
            </OrderCard>
          )}
          <OrderCard id="history" title={t("history")}>
            <NoteForm number={order.number} />
            <ol className="m-0 flex list-none flex-col p-0" data-testid="history">
              {found.history.map((h) => (
                <li key={h.id} className="flex flex-col gap-0.5 border-t border-line-soft py-2.5">
                  {h.status && <strong className="font-semibold">{tc(h.status === "payment_pending" ? "paymentPending" : h.status)}</strong>}
                  {h.note && (
                    <span className="whitespace-pre-line break-words" dir="auto">
                      {h.note}
                    </span>
                  )}
                  <span className="text-[13px] text-muted">
                    {formatDate(h.at, locale, true)} · {h.who.name ?? t(`who.${h.who.kind}`)}
                  </span>
                </li>
              ))}
            </ol>
          </OrderCard>
        </div>
        <div className="flex flex-col gap-4">
          <OrderCard id="customer" title={t("customer")}>
            <p className="m-0 break-words leading-[1.7]">
              <strong className="font-semibold">{order.contactName}</strong>
              <br />
              <a href={`tel:${order.mobile}`} dir="ltr" className="inline-block font-semibold">
                {order.mobile}
              </a>
              <br />
              <a href={`mailto:${order.email}`} dir="ltr" className="inline-block break-all">
                {order.email}
              </a>
            </p>
            <Link href={routes.admin.customer(customerOfOrder(order.number))} className="self-start text-sm font-semibold">
              {t("customerOrders")}
            </Link>
            <h3 className="m-0 mt-1 text-[13px] font-semibold text-muted">{t("deliverTo")}</h3>
            <p className="m-0 break-words leading-[1.7] text-ink-soft">
              {order.address.name} · <span dir="ltr">{order.address.mobile}</span>
              {orderAddressLines(order.address, locale).map((line) => (
                <span key={line}>
                  <br />
                  {line}
                </span>
              ))}
            </p>
          </OrderCard>
          <OrderCard id="payment" title={t("payment")}>
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 [&_dd]:m-0 [&_dd]:text-end [&_dt]:text-muted">
              <dt>{t("placedOn")}</dt>
              <dd>{formatDate(order.createdAt, locale, true)}</dd>
              <dt>{to("payment")}</dt>
              <dd>
                {to(order.paymentMethod)} · {to(`paymentStatus.${order.paymentStatus as "paid"}`)}
              </dd>
              {cod && order.status === "delivered" && (
                <>
                  <dt>{t("cash")}</dt>
                  <dd>{t(codCollected ? "collected" : "notCollected")}</dd>
                </>
              )}
              {found.paymobRef && (
                <>
                  <dt>{t("paymobRef")}</dt>
                  <dd dir="ltr" className="break-all">
                    {found.paymobRef}
                  </dd>
                </>
              )}
              {found.refunded > 0 && (
                <>
                  <dt>{t("refunded")}</dt>
                  <dd>{money(found.refunded)}</dd>
                </>
              )}
              {order.trackingNumber && (
                <>
                  <dt>{t("tracking")}</dt>
                  <dd dir="ltr" className="break-all">
                    {order.trackingNumber}
                  </dd>
                </>
              )}
              {reason && (
                <>
                  <dt>{t("cancelReason")}</dt>
                  <dd>{tr.has(reason as "other") ? tr(reason as "other") : t.has(`systemReasons.${reason as "replaced"}`) ? t(`systemReasons.${reason as "replaced"}`) : reason}</dd>
                </>
              )}
            </dl>
          </OrderCard>
        </div>
      </div>
    </>
  );
}

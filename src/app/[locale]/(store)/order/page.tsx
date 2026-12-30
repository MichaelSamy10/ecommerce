import { Suspense } from "react";
import type { Metadata } from "next";
import { locale as localeParam } from "next/root-params";
import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { formatDate } from "@/lib/dates";
import { getOrderByToken, orderAddressLines } from "@/server/orders";
import { getPublicStoreInfo } from "@/server/settings";
import { RefreshWhilePending } from "@/components/store/checkout/RefreshWhilePending";
import { CancelOrder } from "@/components/store/order/CancelOrder";
import { OrderAddress, OrderCard, OrderTimeline, OrderTotals } from "@/components/store/order/OrderParts";
import { OrderReturns } from "@/components/store/order/OrderReturns";
import { StatusPage } from "@/components/store/StatusPage";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("order");
  // The link is private to the shopper: never indexed, never sent on as a referrer.
  return { title: t("metaTitle"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

/** One order (S-20, J-12), for customers and guests alike: ?key=<its secret>. */
export default function OrderPage({ searchParams }: PageProps<"/[locale]/order">) {
  return (
    <Suspense fallback={<div className="mx-auto h-[600px] max-w-[640px] animate-pulse" />}>
      <Order searchParams={searchParams} />
    </Suspense>
  );
}

async function Order({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { key } = await searchParams;
  const locale = (await localeParam()) as Locale;
  const [order, store, t, tc] = await Promise.all([
    getOrderByToken(typeof key === "string" ? key : ""),
    getPublicStoreInfo(),
    getTranslations("order"),
    getTranslations("confirmation"),
  ]);
  if (!order) return <StatusPage code="404" title={tc("notFoundTitle")} text={tc("notFoundText")} />;

  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-3 px-4 pb-12 pt-6 lg:pb-16 lg:pt-10">
      {order.status === "payment_pending" && order.paymentExpiresAt && <RefreshWhilePending until={order.paymentExpiresAt.getTime() + 60_000} />}
      <div className="flex flex-col gap-1 pb-2">
        <h1 className="m-0 font-heading text-2xl font-semibold lg:text-[28px]">
          {t("title")} <span dir="ltr">#{order.number}</span>
        </h1>
        <p className="m-0 text-sm text-muted">{t("placedOn", { date: formatDate(order.createdAt, locale) })}</p>
      </div>

      <OrderCard id="order-status" title={tc("status")}>
        <OrderTimeline order={order} dates />
        {order.trackingNumber && (
          <p className="m-0 border-t border-line pt-2.5">
            {t("tracking")}{" "}
            <span dir="ltr" className="font-semibold" data-testid="tracking-number">
              {order.trackingNumber}
            </span>
          </p>
        )}
        {order.status === "shipped" && <p className="m-0 leading-relaxed text-ink-soft">{t("shippedNote")}</p>}
      </OrderCard>
      <OrderCard id="order-summary" title={tc("summary")}>
        <OrderTotals order={order} photos />
      </OrderCard>
      <OrderCard id="order-address" title={tc("deliverTo")}>
        <OrderAddress order={order} lines={orderAddressLines(order.address, locale)} />
      </OrderCard>
      <OrderReturns order={order} token={key as string} />
      {(order.status === "placed" || order.status === "confirmed") && <CancelOrder token={key as string} paidByCard={order.paymentStatus === "paid"} />}
      {(store.phone || store.email) && (
        <OrderCard id="order-help" title={t("help")}>
          <p className="m-0 flex flex-wrap gap-x-5 gap-y-1">
            {store.phone && (
              <a href={`tel:${store.phone}`} dir="ltr" className="font-semibold">
                {store.phone}
              </a>
            )}
            {store.email && (
              <a href={`mailto:${store.email}`} dir="ltr" className="font-semibold">
                {store.email}
              </a>
            )}
          </p>
        </OrderCard>
      )}
    </div>
  );
}

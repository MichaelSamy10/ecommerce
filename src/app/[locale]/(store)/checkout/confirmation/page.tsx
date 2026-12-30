import { Suspense } from "react";
import type { Metadata } from "next";
import { locale as localeParam } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import { getOrderByToken, orderAddressLines } from "@/server/orders";
import { getCurrentUser } from "@/server/session";
import { RefreshWhilePending } from "@/components/store/checkout/RefreshWhilePending";
import { OrderAddress, OrderCard, OrderTimeline, OrderTotals } from "@/components/store/order/OrderParts";
import { StatusPage } from "@/components/store/StatusPage";
import { Icon } from "@/components/ui/Icon";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("confirmation");
  // The link is private to the shopper: never indexed, never sent on as a referrer.
  return { title: t("metaTitle"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

/**
 * Order confirmation (S-11, J-06, J-07), opened from Place order, the return from the card payment
 * page, or the confirmation email: ?order=<secret>. A card payment the gateway hasn't confirmed yet
 * shows "Confirming your payment" and checks again every 5 seconds.
 */
export default function ConfirmationPage({ searchParams }: PageProps<"/[locale]/checkout/confirmation">) {
  return (
    <Suspense fallback={<div className="mx-auto h-[600px] max-w-[640px] animate-pulse" />}>
      <Confirmation searchParams={searchParams} />
    </Suspense>
  );
}

/** Keeps a phone number or email left to right inside an Arabic sentence. */
const ltr = (value: string) => `\u2066${value}\u2069`;

async function Confirmation({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { order: token } = await searchParams;
  const locale = (await localeParam()) as Locale;
  const [order, t] = await Promise.all([getOrderByToken(typeof token === "string" ? token : ""), getTranslations("confirmation")]);
  const user = await getCurrentUser();
  if (!order) return <StatusPage code="404" title={t("notFoundTitle")} text={t("notFoundText")} />;

  const confirming = order.status === "payment_pending";
  const cancelled = order.status === "cancelled";

  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-3 px-4 pb-12 pt-8 lg:pb-16 lg:pt-12">
      {confirming && order.paymentExpiresAt && <RefreshWhilePending until={order.paymentExpiresAt.getTime() + 60_000} />}
      <section className="flex flex-col items-center gap-2.5 pb-4 text-center" aria-live="polite">
        <span
          className={`flex h-16 w-16 items-center justify-center rounded-full ${confirming || cancelled ? "bg-accent-soft text-accent" : "bg-accent text-white"}`}
        >
          <Icon name={confirming ? "refresh" : cancelled ? "close" : "check"} size={32} className={confirming ? "animate-spin [animation-duration:2s]" : undefined} />
        </span>
        <h1 className="m-0 mt-1.5 font-heading text-2xl font-semibold lg:text-[28px]" data-testid="confirmation-heading">
          {confirming ? t("pendingHeading") : cancelled ? t("cancelledHeading") : t("heading")}
        </h1>
        <p className="m-0 text-[15px] text-ink-soft">
          {t("orderNumber")}{" "}
          <span className="font-semibold text-ink" dir="ltr" data-testid="order-number">
            #{order.number}
          </span>
        </p>
        {confirming ? (
          <p className="m-0 text-sm leading-[1.7] text-muted">{order.slowConfirming ? t("pendingSlow") : t("pendingText")}</p>
        ) : cancelled ? null : (
          <p className="m-0 text-sm leading-[1.7] text-muted">
            {t("callYou", { mobile: ltr(order.mobile) })} {t("emailSent", { email: ltr(order.email) })}
          </p>
        )}
      </section>

      <OrderCard id="order-status" title={t("status")}>
        <OrderTimeline order={order} />
      </OrderCard>
      <OrderCard id="order-summary" title={t("summary")}>
        <OrderTotals order={order} />
      </OrderCard>
      <OrderCard id="order-address" title={t("deliverTo")}>
        <OrderAddress order={order} lines={orderAddressLines(order.address, locale)} />
      </OrderCard>

      {!user && (
        <section aria-labelledby="save-details" className="flex flex-col gap-2.5 rounded-card bg-accent-soft px-4 py-[18px] lg:px-6">
          <h2 id="save-details" className="m-0 text-[15px] font-semibold text-accent-hover">
            {t("saveTitle")}
          </h2>
          <p className="m-0 text-sm leading-relaxed text-ink-soft">{t("saveText")}</p>
          <Link
            href={{ pathname: routes.signUp, query: { order: token as string } }}
            className="inline-flex h-11 items-center self-start rounded-full bg-accent px-5 text-sm font-semibold text-white no-underline hover:bg-accent-hover hover:text-white"
          >
            {t("createAccount")}
          </Link>
        </section>
      )}

      <div className="flex flex-col gap-2 pt-5">
        <Link
          href={routes.order(token as string)}
          className="flex h-[52px] items-center justify-center rounded-control bg-ink text-base font-semibold text-white no-underline hover:bg-ink-soft hover:text-white"
        >
          {t("trackOrder")}
        </Link>
        <Link href={routes.home} className="flex h-11 items-center justify-center text-[15px] font-semibold text-ink hover:text-accent">
          {t("continueShopping")}
        </Link>
      </div>
    </div>
  );
}

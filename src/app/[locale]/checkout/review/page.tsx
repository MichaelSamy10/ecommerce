import { Suspense } from "react";
import type { Metadata } from "next";
import { locale as localeParam } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { Link, redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatAmount } from "@/lib/money";
import { routes } from "@/lib/routes";
import { loadCart, readCartToken } from "@/server/cart";
import { codAllowed, getPaymentSettings, getShippingZones, readDelivery } from "@/server/checkout";
import { orderAddressLines } from "@/server/orders";
import { CheckoutFrame, SummaryBox, SummaryRow } from "@/components/store/checkout/CheckoutParts";
import { PlaceOrderButton } from "@/components/store/checkout/PlaceOrderButton";
import { Photo } from "@/components/ui/Photo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("checkout");
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

/** Checkout step 2: payment and review (S-09, J-06). */
export default function ReviewPage() {
  return (
    <CheckoutFrame step={2}>
      <Suspense fallback={<div className="h-[640px] flex-1 animate-pulse rounded-card bg-surface" />}>
        <Review />
      </Suspense>
    </CheckoutFrame>
  );
}

const card = "flex flex-col gap-3 rounded-card bg-surface p-4 lg:p-6";

async function Review() {
  const locale = (await localeParam()) as Locale;
  const token = await readCartToken();
  const [cart, delivery, zones, settings, t, tm] = await Promise.all([
    loadCart(token),
    readDelivery(token),
    getShippingZones(),
    getPaymentSettings(),
    getTranslations("checkout"),
    getTranslations("money"),
  ]);
  if (cart.lines.length === 0 || cart.blocked) redirect({ href: routes.cart, locale });
  const zone = zones.find((z) => z.code === delivery?.governorate);
  if (!delivery || !zone?.active) redirect({ href: routes.checkout, locale });

  const money = (p: number) => tm("amount", { amount: formatAmount(p) });
  const total = cart.subtotal + zone.fee;
  const cod = codAllowed(settings, total);
  const address = orderAddressLines({ ...delivery, governorate: zone.name }, locale);

  return (
    <>
      <div className="flex min-w-0 flex-1 flex-col gap-3 lg:max-w-[720px] lg:gap-4">
        <section aria-labelledby="deliver-to" className={`${card} gap-1.5`}>
          <div className="flex items-center justify-between gap-4">
            <h2 id="deliver-to" className="m-0 text-[15px] font-semibold lg:text-base">
              {t("deliverTo")}
            </h2>
            <Link
              href={routes.checkout}
              aria-label={t("editDelivery")}
              className="inline-flex min-h-8 items-center text-sm font-semibold"
            >
              {t("edit")}
            </Link>
          </div>
          <p className="m-0 text-sm leading-[1.7] text-ink-soft">
            {delivery.name} · <span dir="ltr">{delivery.mobile}</span> · <span dir="ltr">{delivery.email}</span>
            {address.map((line) => (
              <span key={line}>
                <br />
                {line}
              </span>
            ))}
          </p>
        </section>

        <section aria-labelledby="review-items" className={card}>
          <h2 id="review-items" className="m-0 text-[15px] font-semibold lg:text-base">
            {t("items", { count: cart.count })}
          </h2>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {cart.lines.map((l) => (
              <li key={l.id} className="flex items-center gap-2.5">
                <span className="relative h-16 w-12 flex-none overflow-hidden rounded-lg bg-sand">
                  {l.image && <Photo src={l.image.url} alt="" fill sizes="48px" className="object-cover" />}
                </span>
                <span className="flex min-w-0 flex-1 flex-col text-sm">
                  <span>{l.name[locale]}</span>
                  <span className="text-[13px] text-muted">
                    {t("itemDetail", { colour: l.colour[locale], size: l.size, quantity: l.quantity })}
                  </span>
                </span>
                <span className="text-sm font-semibold">{money(l.price * l.quantity)}</span>
              </li>
            ))}
          </ul>
        </section>

        <fieldset className="m-0 flex flex-col gap-2.5 border-0 p-0">
          <legend className="px-1 pb-2.5 text-[15px] font-semibold lg:text-base">{t("paymentMethod")}</legend>
          <label
            className={`flex items-start gap-3 rounded-card border-2 bg-surface p-4 ${
              cod ? "cursor-pointer border-accent" : "border-transparent opacity-60"
            }`}
          >
            <input
              type="radio"
              name="payment"
              value="cod"
              defaultChecked={cod}
              disabled={!cod}
              className="mt-0.5 h-5 w-5 accent-accent"
            />
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-[15px] font-semibold">{t("cod")}</span>
              <span className="text-[13px] text-muted">
                {cod ? t("codText") : t("codOverLimit", { limit: money(settings.codLimit) })}
              </span>
            </span>
          </label>
          <label className="flex items-start gap-3 rounded-card border-2 border-transparent bg-surface p-4 opacity-60">
            <input type="radio" name="payment" value="card" disabled className="mt-0.5 h-5 w-5 accent-accent" />
            <span className="flex flex-1 flex-col gap-1.5">
              <span className="text-[15px] font-semibold">{t("card")}</span>
              <span className="text-[13px] text-muted">{t("cardSoon")}</span>
              <span className="flex gap-1.5">
                {["Visa", "Mastercard", "Meeza"].map((b) => (
                  <span key={b} className="rounded-md border border-field px-2 py-0.5 text-[11px] font-semibold" dir="ltr">
                    {b}
                  </span>
                ))}
              </span>
            </span>
          </label>
        </fieldset>
      </div>

      <SummaryBox
        rows={
          <>
            <SummaryRow label={t("subtotalCount", { count: cart.count })} value={money(cart.subtotal)} />
            <SummaryRow label={t("deliveryTo", { governorate: zone.name[locale] })} value={money(zone.fee)} />
          </>
        }
        total={money(total)}
      >
        <p className="m-0 text-xs leading-relaxed text-muted">
          {t.rich("terms", { link: (chunks) => <Link href={routes.returnsPolicy}>{chunks}</Link> })}
        </p>
        {cod ? (
          <PlaceOrderButton expectedTotal={total} />
        ) : (
          <p role="alert" className="m-0 text-sm font-semibold text-warn-ink">
            {t("noPayment", { limit: money(settings.codLimit) })}
          </p>
        )}
      </SummaryBox>
    </>
  );
}

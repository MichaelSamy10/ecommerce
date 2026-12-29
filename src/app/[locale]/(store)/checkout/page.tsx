import { Suspense } from "react";
import type { Metadata } from "next";
import { locale as localeParam } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import { loadCart, readCartToken, readyForCheckout } from "@/server/cart";
import { getShippingZones, readDelivery } from "@/server/checkout";
import { getAddresses } from "@/server/addresses";
import { getCurrentUser } from "@/server/session";
import { CheckoutFrame } from "@/components/store/checkout/CheckoutParts";
import { DeliveryForm } from "@/components/store/checkout/DeliveryForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("checkout");
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

/** Checkout step 1: delivery details (S-08, J-06). */
export default function CheckoutPage() {
  return (
    <CheckoutFrame step={1}>
      <Suspense fallback={<div className="h-[640px] flex-1 animate-pulse rounded-card bg-surface" />}>
        <Delivery />
      </Suspense>
    </CheckoutFrame>
  );
}

async function Delivery() {
  const locale = (await localeParam()) as Locale;
  const token = await readCartToken();
  const user = await getCurrentUser();
  const [cart, zones, saved, addresses] = await Promise.all([
    loadCart(token, { save: false }),
    getShippingZones(),
    readDelivery(token),
    user ? getAddresses(user.id, locale) : [],
  ]);
  if (!readyForCheckout(cart)) redirect({ href: routes.cart, locale });
  return <DeliveryForm zones={zones} saved={saved} count={cart.count} subtotal={cart.subtotal} customer={user && { name: user.name, mobile: user.mobile, email: user.email }} addresses={addresses} />;
}

import { Suspense } from "react";
import type { Metadata } from "next";
import { locale as localeParam } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import { loadCart, readCartToken } from "@/server/cart";
import { getShippingZones, readDelivery } from "@/server/checkout";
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
  const [cart, zones, saved, user] = await Promise.all([loadCart(token), getShippingZones(), readDelivery(token), getCurrentUser()]);
  // Checkout needs items, all of them still available (FR-011).
  if (cart.lines.length === 0 || cart.blocked) redirect({ href: routes.cart, locale });
  return <DeliveryForm zones={zones} saved={saved} count={cart.count} subtotal={cart.subtotal} signedIn={user !== null} />;
}

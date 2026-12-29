import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { routes } from "@/lib/routes";
import { requireCustomer } from "@/server/account-page";
import { getAddresses } from "@/server/addresses";
import { getShippingZones } from "@/server/checkout";
import { AddressBook } from "@/components/store/account/AddressBook";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account");
  return { title: t("addresses"), robots: { index: false, follow: false } };
}

/** My account → Addresses (S-18, J-11). */
export default async function AddressesPage() {
  const t = await getTranslations("account");
  return (
    <>
      <h1 className="m-0 font-heading text-2xl font-semibold lg:text-[28px]">{t("addresses")}</h1>
      <Suspense fallback={<div className="h-[240px] animate-pulse rounded-card bg-surface" />}>
        <Addresses />
      </Suspense>
    </>
  );
}

async function Addresses() {
  const { user, locale } = await requireCustomer(routes.addresses);
  const [addresses, zones] = await Promise.all([getAddresses(user.id, locale), getShippingZones()]);
  return <AddressBook addresses={addresses} zones={zones} customer={{ name: user.name, mobile: user.mobile }} />;
}

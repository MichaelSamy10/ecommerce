import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { one, type Search } from "@/lib/query";
import { routes } from "@/lib/routes";
import { getAdminSettings } from "@/server/admin/settings";
import { getAdminLocale, requireAdmin } from "@/server/admin/session";
import { PageHead } from "@/components/admin/PageHead";
import { PaymentsForm } from "@/components/admin/settings/PaymentsForm";
import { ShippingForm } from "@/components/admin/settings/ShippingForm";
import { StoreInfoForm } from "@/components/admin/settings/StoreInfoForm";
import { Tabs } from "@/components/admin/Tabs";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.settings");
  return { title: t("title") };
}

const TABS = ["shipping", "payments", "store"] as const;

/** Settings (S-35, J-22): delivery fees per governorate, payment methods, store info. */
export default async function SettingsPage({ searchParams }: PageProps<"/[locale]/admin/settings">) {
  const t = await getTranslations("admin.settings");
  return (
    <>
      <PageHead title={t("title")} />
      <Suspense fallback={<div className="h-[480px] animate-pulse rounded-card bg-surface" />}>
        <Settings searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Settings({ searchParams }: { searchParams: Promise<Search> }) {
  const tab = (one((await searchParams).tab, TABS) || "shipping") as (typeof TABS)[number];
  await requireAdmin(routes.admin.settings(tab));
  const [settings, t, locale] = await Promise.all([getAdminSettings(), getTranslations("admin.settings"), getAdminLocale()]);
  return (
    <>
      <Tabs
        label={t("tabsLabel")}
        tabs={TABS.map((k) => ({ key: k, label: t(`tabs.${k}`), href: { pathname: routes.admin.settings(), query: (k === "shipping" ? {} : { tab: k }) as Record<string, string> }, current: k === tab }))}
      />
      {tab === "shipping" && <ShippingForm zones={settings.zones} locale={locale} />}
      {tab === "payments" && <PaymentsForm {...settings.payments} />}
      {tab === "store" && <StoreInfoForm {...settings.store} />}
    </>
  );
}

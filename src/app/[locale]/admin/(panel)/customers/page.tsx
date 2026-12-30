import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { one, pageNumber, type Search } from "@/lib/query";
import { routes } from "@/lib/routes";
import { CUSTOMER_TABS, listCustomers, type CustomerKind } from "@/server/admin/customers";
import { getAdminLocale, requireAdmin } from "@/server/admin/session";
import { CustomersTable } from "@/components/admin/customers/CustomersTable";
import { FilterBar } from "@/components/admin/FilterBar";
import { PageHead } from "@/components/admin/PageHead";
import { Pager } from "@/components/admin/Pager";
import { Tabs } from "@/components/admin/Tabs";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.customers");
  return { title: t("title") };
}

/** Customers (S-34, J-23): accounts and guests, searched by name, email or mobile. */
export default async function CustomersPage({ searchParams }: PageProps<"/[locale]/admin/customers">) {
  const t = await getTranslations("admin.customers");
  return (
    <>
      <PageHead title={t("title")} />
      <Suspense fallback={<div className="h-[480px] animate-pulse rounded-card bg-surface" />}>
        <Customers searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Customers({ searchParams }: { searchParams: Promise<Search> }) {
  const s = await searchParams;
  const kind = one(s.kind, CUSTOMER_TABS) as CustomerKind | "";
  await requireAdmin(routes.admin.customers(kind || undefined));
  const q = one(s.q).slice(0, 100);
  const page = pageNumber(s.page);
  const [{ rows, pages, counts }, t, locale] = await Promise.all([listCustomers({ q, kind: kind || null, page }), getTranslations("admin.customers"), getAdminLocale()]);
  const filled = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));
  const tab = (key: CustomerKind | "", label: string, count: number) => ({ key: key || "all", label, count, href: { pathname: routes.admin.customers(), query: filled({ kind: key, q }) }, current: key === kind });
  return (
    <>
      <Tabs label={t("kind")} tabs={[tab("", t("all"), counts.account + counts.guest), ...CUSTOMER_TABS.map((k) => tab(k, t(`tabs.${k}`), counts[k]))]} />
      <FilterBar search={{ label: t("searchLabel"), value: q }} keep={kind ? { kind } : {}} />
      <CustomersTable rows={rows} locale={locale} empty={t("empty")} />
      <Pager page={page} pages={pages} path={routes.admin.customers()} query={filled({ kind, q })} />
    </>
  );
}

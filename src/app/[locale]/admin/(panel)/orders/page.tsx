import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cairoDay } from "@/lib/dates";
import { one, pageNumber, type Search } from "@/lib/query";
import { routes } from "@/lib/routes";
import { listOrders, ORDER_TABS } from "@/server/admin/orders";
import { getAdminLocale, requireAdmin } from "@/server/admin/session";
import type { OrderStatus } from "@/server/orders";
import { FilterBar } from "@/components/admin/FilterBar";
import { OrdersTable } from "@/components/admin/OrdersTable";
import { PageHead } from "@/components/admin/PageHead";
import { Pager } from "@/components/admin/Pager";
import { Tabs } from "@/components/admin/Tabs";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.orders");
  return { title: t("title") };
}

/** Orders (S-31, J-20): by status, with search and dates. Placed ones come oldest first. */
export default async function OrdersPage({ searchParams }: PageProps<"/[locale]/admin/orders">) {
  const t = await getTranslations("admin.orders");
  return (
    <>
      <PageHead title={t("title")} />
      <Suspense fallback={<div className="h-[480px] animate-pulse rounded-card bg-surface" />}>
        <Orders searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Orders({ searchParams }: { searchParams: Promise<Search> }) {
  const s = await searchParams;
  const status = one(s.status, ORDER_TABS) as OrderStatus | "";
  await requireAdmin(routes.admin.orders(status || undefined));
  const q = one(s.q).slice(0, 100);
  const from = cairoDay(one(s.from)) ? one(s.from) : "";
  const to = cairoDay(one(s.to)) ? one(s.to) : "";
  const page = pageNumber(s.page);
  const [{ rows, pages, counts }, t, tc, locale] = await Promise.all([
    listOrders({ q, status: status || null, from: cairoDay(from), before: cairoDay(to, 1), page }),
    getTranslations("admin.orders"),
    getTranslations("confirmation"),
    getAdminLocale(),
  ]);
  const filled = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));
  const tab = (key: OrderStatus | "", label: string, count: number) => ({ key: key || "all", label, count, href: { pathname: routes.admin.orders(), query: filled({ status: key, q, from, to }) }, current: key === status });
  return (
    <>
      <Tabs
        label={t("status")}
        tabs={[tab("", t("all"), Object.values(counts).reduce((n, c) => n + c, 0)), ...ORDER_TABS.map((k) => tab(k, tc(k === "payment_pending" ? "paymentPending" : k), counts[k] ?? 0))]}
      />
      <FilterBar
        search={{ label: t("searchLabel"), value: q }}
        dates={[
          { name: "from", label: t("from"), value: from },
          { name: "to", label: t("to"), value: to },
        ]}
        keep={status ? { status } : {}}
      />
      <OrdersTable orders={rows} locale={locale} empty={t("empty")} />
      <Pager page={page} pages={pages} path={routes.admin.orders()} query={filled({ status, q, from, to })} />
    </>
  );
}

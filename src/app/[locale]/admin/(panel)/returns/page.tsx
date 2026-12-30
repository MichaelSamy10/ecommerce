import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { one, pageNumber, type Search } from "@/lib/query";
import { routes } from "@/lib/routes";
import { listReturns, RETURN_TABS } from "@/server/admin/returns";
import { getAdminLocale, requireAdmin } from "@/server/admin/session";
import type { ReturnStatus } from "@/server/orders";
import { FilterBar } from "@/components/admin/FilterBar";
import { PageHead } from "@/components/admin/PageHead";
import { Pager } from "@/components/admin/Pager";
import { ReturnsTable } from "@/components/admin/returns/ReturnsTable";
import { Tabs } from "@/components/admin/Tabs";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.returns");
  return { title: t("title") };
}

/** Returns (S-33, J-21): by status, with search. Requests come oldest first. */
export default async function ReturnsPage({ searchParams }: PageProps<"/[locale]/admin/returns">) {
  const t = await getTranslations("admin.returns");
  return (
    <>
      <PageHead title={t("title")} />
      <Suspense fallback={<div className="h-[480px] animate-pulse rounded-card bg-surface" />}>
        <Returns searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Returns({ searchParams }: { searchParams: Promise<Search> }) {
  const s = await searchParams;
  const status = one(s.status, RETURN_TABS) as ReturnStatus | "";
  await requireAdmin(routes.admin.returns(status || undefined));
  const q = one(s.q).slice(0, 100);
  const page = pageNumber(s.page);
  const [{ rows, pages, counts }, t, locale] = await Promise.all([listReturns({ q, status: status || null, page }), getTranslations("admin.returns"), getAdminLocale()]);
  const filled = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));
  const tab = (key: ReturnStatus | "", label: string, count: number) => ({ key: key || "all", label, count, href: { pathname: routes.admin.returns(), query: filled({ status: key, q }) }, current: key === status });
  return (
    <>
      <Tabs label={t("status")} tabs={[tab("", t("all"), Object.values(counts).reduce((n, c) => n + c, 0)), ...RETURN_TABS.map((k) => tab(k, t(`tabs.${k}`), counts[k] ?? 0))]} />
      <FilterBar search={{ label: t("searchLabel"), value: q }} keep={status ? { status } : {}} />
      <ReturnsTable rows={rows} locale={locale} empty={t("empty")} />
      <Pager page={page} pages={pages} path={routes.admin.returns()} query={filled({ status, q })} />
    </>
  );
}

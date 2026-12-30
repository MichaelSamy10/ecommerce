import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { one, pageNumber, type Search } from "@/lib/query";
import { routes } from "@/lib/routes";
import { listStock } from "@/server/admin/inventory";
import { getAdminLocale, requireAdmin } from "@/server/admin/session";
import { FilterBar } from "@/components/admin/FilterBar";
import { PageHead } from "@/components/admin/PageHead";
import { Pager } from "@/components/admin/Pager";
import { StockField } from "@/components/admin/StockField";
import { Empty, Table } from "@/components/admin/Table";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.menu");
  return { title: t("inventory") };
}

/** Inventory (S-30, J-19): stock of every colour and size, changed in place. */
export default async function InventoryPage({ searchParams }: PageProps<"/[locale]/admin/inventory">) {
  const t = await getTranslations("admin.menu");
  return (
    <>
      <PageHead title={t("inventory")} />
      <Suspense fallback={<div className="h-[480px] animate-pulse rounded-card bg-surface" />}>
        <Inventory searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Inventory({ searchParams }: { searchParams: Promise<Search> }) {
  const s = await searchParams;
  const stock = one(s.stock, ["low"]);
  await requireAdmin(stock ? routes.admin.lowStock : routes.admin.inventory);
  const q = one(s.q).slice(0, 100);
  const page = pageNumber(s.page);
  const [{ rows, pages }, t, locale] = await Promise.all([listStock({ q, low: stock === "low", page }), getTranslations("admin.inventory"), getAdminLocale()]);
  return (
    <>
      <FilterBar
        search={{ label: t("searchLabel"), value: q }}
        filters={[{ name: "stock", label: t("show"), value: stock, options: [{ value: "", label: t("all") }, { value: "low", label: t("low") }] }]}
      />
      {rows.length === 0 ? (
        <Empty>{t(q ? "noMatch" : stock ? "wellStocked" : "none")}</Empty>
      ) : (
        <Table label={t("list")} head={[t("product"), t("colour"), t("size"), t("sku"), t("onHand"), t("reserved"), t("available")]}>
          {rows.map((v) => (
            <tr key={v.id}>
              <td className="min-w-[180px]">
                <Link href={routes.admin.product(v.productId)} className="font-semibold no-underline">
                  {v.name[locale]}
                </Link>
                {!v.published && <span className="block text-[13px] text-muted">{t("draft")}</span>}
              </td>
              <td>{v.colour[locale]}</td>
              <td>{v.size}</td>
              <td className="whitespace-nowrap">
                <span dir="ltr">{v.sku}</span>
              </td>
              <td>
                <StockField id={v.id} stock={v.onHand} name={[v.name[locale], v.colour[locale], v.size].join(" ")} />
              </td>
              <td>{v.reserved}</td>
              <td className="whitespace-nowrap">
                {v.available}
                {v.low && <span className={`ms-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${v.available === 0 ? "bg-line-soft text-sale" : "bg-warn-soft text-warn-ink"}`}>{t(v.available === 0 ? "out" : "low")}</span>}
              </td>
            </tr>
          ))}
        </Table>
      )}
      <Pager page={page} pages={pages} path={routes.admin.inventory} query={Object.fromEntries(Object.entries({ q, stock }).filter(([, v]) => v))} />
    </>
  );
}

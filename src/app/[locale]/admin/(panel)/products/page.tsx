import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatAmount } from "@/lib/money";
import { one, pageNumber, type Search } from "@/lib/query";
import { routes } from "@/lib/routes";
import { getEditorOptions, listProducts } from "@/server/admin/products";
import { getAdminLocale, requireAdmin } from "@/server/admin/session";
import { FilterBar } from "@/components/admin/FilterBar";
import { PageHead } from "@/components/admin/PageHead";
import { Pager } from "@/components/admin/Pager";
import { PublishButton } from "@/components/admin/products/PublishButton";
import { Empty, Table } from "@/components/admin/Table";
import { Photo } from "@/components/ui/Photo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.menu");
  return { title: t("products") };
}

/** Products (S-28, J-18): search, filters, publish or unpublish, and a way into the editor. */
export default async function ProductsPage({ searchParams }: PageProps<"/[locale]/admin/products">) {
  const t = await getTranslations("admin");
  return (
    <>
      <PageHead title={t("menu.products")} action={<AddProduct label={t("products.add")} />} />
      <Suspense fallback={<div className="h-[480px] animate-pulse rounded-card bg-surface" />}>
        <Products searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const AddProduct = ({ label }: { label: string }) => (
  <Link href={routes.admin.newProduct} className="inline-flex h-12 items-center rounded-control bg-ink px-6 text-[15px] font-semibold text-white no-underline hover:bg-ink-soft hover:text-white">
    {label}
  </Link>
);

async function Products({ searchParams }: { searchParams: Promise<Search> }) {
  await requireAdmin(routes.admin.products);
  const s = await searchParams;
  const q = one(s.q).slice(0, 100);
  const status = one(s.status, ["draft", "published"]);
  const stock = one(s.stock, ["low", "out"]);
  const category = one(s.category);
  const page = pageNumber(s.page);
  const [{ rows, pages, any }, options, t, tm, locale] = await Promise.all([
    listProducts({ q, category: /^\d{1,9}$/.test(category) ? Number(category) : null, status: (status || null) as "draft" | null, stock: (stock || null) as "low" | null, page }),
    getEditorOptions(),
    getTranslations("admin.products"),
    getTranslations("money"),
    getAdminLocale(),
  ]);
  if (!any) return <Empty action={<AddProduct label={t("add")} />}>{t("none")}</Empty>;
  const all = { value: "", label: t("all") };
  return (
    <>
      <FilterBar
        search={{ label: t("searchLabel"), value: q }}
        filters={[
          { name: "category", label: t("category"), value: category, options: [all, ...options.categories.flatMap((d) => [{ value: String(d.id), label: d.name[locale] }, ...d.children.map((c) => ({ value: String(c.id), label: `${d.name[locale]} · ${c.name[locale]}` }))])] },
          { name: "status", label: t("status"), value: status, options: [all, { value: "published", label: t("published") }, { value: "draft", label: t("draft") }] },
          { name: "stock", label: t("stock"), value: stock, options: [all, { value: "low", label: t("lowStock") }, { value: "out", label: t("outOfStock") }] },
        ]}
      />
      {rows.length === 0 ? (
        <Empty>{t("noMatch")}</Empty>
      ) : (
        <Table label={t("list")} head={[t("product"), t("category"), t("price"), t("stock"), t("status"), <span key="a" className="sr-only">{t("actions")}</span>]}>
          {rows.map((p) => (
            <tr key={p.id}>
              <td>
                <Link href={routes.admin.product(p.id)} className="flex min-w-[220px] items-center gap-3 font-semibold no-underline">
                  {p.image ? <Photo src={p.image} alt="" width={42} height={56} className="h-14 w-[42px] flex-none rounded-lg bg-sand object-cover" /> : <span className="h-14 w-[42px] flex-none rounded-lg bg-line-soft" />}
                  {p.name[locale]}
                </Link>
              </td>
              <td>{p.category[locale]}</td>
              <td className="whitespace-nowrap">{p.price ? tm("amount", { amount: formatAmount(p.price) }) : "–"}</td>
              <td className={p.stock === 0 ? "font-semibold text-sale" : p.low ? "font-semibold text-warn-ink" : ""}>{p.stock}</td>
              <td>
                <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${p.published ? "bg-accent-soft text-accent" : "bg-line-soft text-ink-soft"}`}>{t(p.published ? "published" : "draft")}</span>
              </td>
              <td className="text-end">
                <PublishButton id={p.id} name={p.name[locale]} published={p.published} />
              </td>
            </tr>
          ))}
        </Table>
      )}
      <Pager page={page} pages={pages} path={routes.admin.products} query={Object.fromEntries(Object.entries({ q, category, status, stock }).filter(([, v]) => v))} />
    </>
  );
}

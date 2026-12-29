import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { routes } from "@/lib/routes";
import { getEditorOptions, getProductForEdit } from "@/server/admin/products";
import { requireAdmin } from "@/server/admin/session";
import { BackLink } from "@/components/admin/BackLink";
import { ProductEditor } from "@/components/admin/products/ProductEditor";
import { Empty } from "@/components/admin/Table";
import { Fresh } from "@/components/ui/Fresh";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.products");
  return { title: t("edit") };
}

/** Edit a product (S-29, J-18). */
export default function EditProductPage({ params }: PageProps<"/[locale]/admin/products/[id]">) {
  return (
    <Suspense fallback={<div className="h-[600px] animate-pulse rounded-card bg-surface" />}>
      <Editor params={params} />
    </Suspense>
  );
}

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin(/^\d{1,9}$/.test(id) ? routes.admin.product(Number(id)) : routes.admin.products);
  const [product, options, t] = await Promise.all([/^\d{1,9}$/.test(id) ? getProductForEdit(Number(id)) : null, getEditorOptions(), getTranslations("admin.products")]);
  if (!product) {
    return (
      <>
        <BackLink href={routes.admin.products}>{t("back")}</BackLink>
        <Empty>{t("gone")}</Empty>
      </>
    );
  }
  // The key starts the editor afresh after a save, with the saved product.
  return (
    <Fresh>
      <ProductEditor key={product.version} product={product} options={options} />
    </Fresh>
  );
}

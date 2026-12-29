import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { routes } from "@/lib/routes";
import { getEditorOptions } from "@/server/admin/products";
import { requireAdmin } from "@/server/admin/session";
import { ProductEditor } from "@/components/admin/products/ProductEditor";
import { Fresh } from "@/components/ui/Fresh";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.products");
  return { title: t("add") };
}

/** A new product (S-29, J-18). */
export default function NewProductPage() {
  return (
    <Suspense fallback={<div className="h-[600px] animate-pulse rounded-card bg-surface" />}>
      <Editor />
    </Suspense>
  );
}

async function Editor() {
  await requireAdmin(routes.admin.newProduct);
  return (
    <Fresh>
      <ProductEditor product={null} options={await getEditorOptions()} />
    </Fresh>
  );
}

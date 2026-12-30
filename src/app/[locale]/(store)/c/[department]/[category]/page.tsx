import { Suspense } from "react";
import type { Metadata } from "next";
import { locale as localeParam } from "next/root-params";
import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import { alternates } from "@/lib/seo";
import { getDepartments } from "@/server/catalog";
import { getCategoryPath } from "@/server/listing";
import { CategoryPage, ListingSkeleton } from "@/components/store/listing/CategoryPage";

/** Prerender every subcategory; ones added later render on first visit. */
export async function generateStaticParams() {
  return (await getDepartments()).flatMap((d) =>
    d.children.map((c) => ({ department: d.slug, category: c.slug })),
  );
}

export async function generateMetadata({ params }: PageProps<"/[locale]/c/[department]/[category]">): Promise<Metadata> {
  const { department, category } = await params;
  const locale = (await localeParam()) as Locale;
  const path = await getCategoryPath(department, category);
  if (!path?.category) return {};
  const t = await getTranslations("listing");
  const name = path.category.name[locale];
  return {
    title: `${name} · ${path.department.name[locale]}`,
    description: t("metaDescription", { category: name }),
    alternates: alternates(locale, routes.category(department, category)),
  };
}

/** One subcategory, e.g. /en/c/women/dresses (S-03, J-02). */
export default function SubcategoryPage({ params, searchParams }: PageProps<"/[locale]/c/[department]/[category]">) {
  // Read inside <Suspense>, like the department page: subcategories added later have no prerendered page.
  return (
    <Suspense fallback={<ListingSkeleton title="" breadcrumb={null} />}>
      <Subcategory params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Subcategory({ params, searchParams }: Pick<PageProps<"/[locale]/c/[department]/[category]">, "params" | "searchParams">) {
  const { department, category } = await params;
  return <CategoryPage dept={department} cat={category} searchParams={searchParams} />;
}

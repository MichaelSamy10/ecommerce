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

/** Prerender every department; ones added later render on first visit. */
export async function generateStaticParams() {
  return (await getDepartments()).map((d) => ({ department: d.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/c/[department]">): Promise<Metadata> {
  const { department } = await params;
  const locale = (await localeParam()) as Locale;
  const path = await getCategoryPath(department);
  if (!path) return {};
  const t = await getTranslations("listing");
  const name = path.department.name[locale];
  return {
    title: name,
    description: t("metaDescription", { category: name }),
    alternates: alternates(locale, routes.department(department)),
  };
}

/** All products in a department, e.g. /en/c/women (S-03). */
export default function DepartmentPage({ params, searchParams }: PageProps<"/[locale]/c/[department]">) {
  // The department is read inside <Suspense>: a department added later has no prerendered page,
  // and the shared shell Next.js keeps for those must not wait for it (Cache Components).
  return (
    <Suspense fallback={<ListingSkeleton title="" breadcrumb={null} />}>
      <Department params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Department({ params, searchParams }: Pick<PageProps<"/[locale]/c/[department]">, "params" | "searchParams">) {
  const { department } = await params;
  return <CategoryPage dept={department} searchParams={searchParams} />;
}

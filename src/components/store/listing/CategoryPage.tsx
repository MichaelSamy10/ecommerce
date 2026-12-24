import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { locale as localeParam } from "next/root-params";
import type { Locale } from "@/i18n/routing";
import { parseListingQuery, queryKey } from "@/lib/listing";
import { routes } from "@/lib/routes";
import { getCategoryPath, getListing, getListingFacets, type CategoryPath, type ListingFacets } from "@/server/listing";
import { Breadcrumb } from "./Breadcrumb";
import { CategoryBrowser } from "./CategoryBrowser";
import { columns, productGrid, toolbar } from "./layout";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Category page (S-03) for a department (/c/women) or a subcategory (/c/women/dresses).
 * The breadcrumb, title and filter options don't depend on the URL query, so they are part of
 * the prerendered shell; the results read the query and stream in.
 */
export async function CategoryPage({ dept, cat, searchParams }: { dept: string; cat?: string; searchParams: SearchParams }) {
  const locale = (await localeParam()) as Locale;
  const path = await getCategoryPath(dept, cat);
  if (!path) notFound();
  const facets = await getListingFacets(path);

  const title = (path.category ?? path.department).name[locale];
  const breadcrumb = (
    <Breadcrumb
      items={
        path.category
          ? [{ label: path.department.name[locale], href: routes.department(path.department.slug) }, { label: title }]
          : [{ label: title }]
      }
    />
  );

  return (
    <Suspense fallback={<ListingSkeleton title={title} breadcrumb={breadcrumb} />}>
      <Results path={path} facets={facets} searchParams={searchParams} title={title} breadcrumb={breadcrumb} />
    </Suspense>
  );
}

async function Results({
  path,
  facets,
  searchParams,
  title,
  breadcrumb,
}: {
  path: CategoryPath;
  facets: ListingFacets;
  searchParams: SearchParams;
  title: string;
  breadcrumb: ReactNode;
}) {
  const query = parseListingQuery(await searchParams);
  const listing = await getListing(path, query);
  const dept = path.department.slug;
  const cat = path.category?.slug ?? null;
  return (
    <CategoryBrowser
      // A different category starts fresh instead of reusing the previous one's state.
      key={`${dept}/${cat ?? ""}`}
      dept={dept}
      cat={cat}
      title={title}
      breadcrumb={breadcrumb}
      facets={facets}
      initial={{ key: queryKey(query), listing }}
    />
  );
}

/** Shown while the results stream in: same header, grey tiles where the products go. */
function ListingSkeleton({ title, breadcrumb }: { title: string; breadcrumb: ReactNode }) {
  return (
    <div className="mx-auto max-w-page px-5 pb-4 lg:px-6" aria-busy="true">
      <div className="pt-4 lg:pt-8">{breadcrumb}</div>
      <div className={toolbar}>
        <h1 className="m-0 font-heading text-[26px] font-semibold lg:text-4xl">{title}</h1>
        <span />
        <div className="mt-3 h-11 rounded-control bg-line-soft lg:hidden" />
        <div className="mt-3 h-11 rounded-control bg-line-soft lg:ms-auto lg:mt-0 lg:w-64" />
      </div>
      <div className={columns}>
        <div className="hidden lg:block" />
        <div>
          <ul className={productGrid}>
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="flex flex-col gap-2">
                <div className="aspect-[3/4] animate-pulse rounded-[12px] bg-line-soft lg:rounded-card" />
                <div className="h-4 w-3/4 rounded bg-line-soft" />
                <div className="h-4 w-1/3 rounded bg-line-soft" />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

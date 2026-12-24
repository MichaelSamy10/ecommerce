import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { locale as localeParam } from "next/root-params";
import type { Locale } from "@/i18n/routing";
import { parseListingQuery, queryKey } from "@/lib/listing";
import { routes } from "@/lib/routes";
import { getCategoryPath, getListing, getListingFacets, type ListingScope } from "@/server/listing";
import { Breadcrumb } from "./Breadcrumb";
import { ListingBrowser } from "./ListingBrowser";
import { columns, productGrid, toolbar, toolbarControlsRow, toolbarTitleRow } from "./layout";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Category page (S-03) for a department (/c/women) or a subcategory (/c/women/dresses).
 * The breadcrumb and title don't depend on the URL query, so they are part of the
 * prerendered shell; the results read the query and stream in.
 */
export async function CategoryPage({ dept, cat, searchParams }: { dept: string; cat?: string; searchParams: SearchParams }) {
  const locale = (await localeParam()) as Locale;
  const path = await getCategoryPath(dept, cat);
  if (!path) notFound();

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
  const scope: ListingScope = { kind: "category", path };

  return (
    <Suspense fallback={<ListingSkeleton title={title} breadcrumb={breadcrumb} />}>
      <ListingResults
        scope={scope}
        api={{ dept: path.department.slug, ...(path.category && { cat: path.category.slug }) }}
        searchParams={searchParams}
        title={title}
        breadcrumb={breadcrumb}
      />
    </Suspense>
  );
}

/** Reads the URL query, loads the first results and hands over to the browser component. */
export async function ListingResults({
  scope,
  api,
  keep,
  searchParams,
  title,
  breadcrumb,
  empty,
}: {
  scope: ListingScope;
  /** how the browser asks /api/listing for this listing */
  api: Record<string, string>;
  keep?: Record<string, string>;
  searchParams: SearchParams;
  title: string;
  breadcrumb: ReactNode;
  empty?: ReactNode;
}) {
  const query = parseListingQuery(await searchParams);
  const [facets, listing] = await Promise.all([getListingFacets(scope), getListing(scope, query)]);
  return (
    <ListingBrowser
      // Another category or search term starts fresh instead of reusing this one's state.
      key={new URLSearchParams(api).toString()}
      scope={api}
      keep={keep}
      title={title}
      breadcrumb={breadcrumb}
      facets={facets}
      initial={{ key: queryKey(query), listing }}
      empty={empty}
    />
  );
}

/** Shown while the results stream in: same header, grey tiles where the products go. */
export function ListingSkeleton({ title, breadcrumb }: { title: ReactNode; breadcrumb: ReactNode }) {
  return (
    <div className="mx-auto max-w-page px-5 pb-4 lg:px-6" aria-busy="true">
      <div className="pt-4 lg:pt-8">{breadcrumb}</div>
      <div className={toolbar}>
        <div className={toolbarTitleRow}>
          <h1 className="m-0 min-w-0 font-heading text-[26px] font-semibold lg:text-4xl">{title}</h1>
        </div>
        <div className={toolbarControlsRow}>
          <div className="h-11 rounded-control bg-line-soft lg:hidden" />
          <div className="h-11 rounded-control bg-line-soft lg:ms-auto lg:w-64" />
        </div>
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

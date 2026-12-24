import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cleanTerm, isSearchable } from "@/lib/search";
import { getDepartments } from "@/server/catalog";
import { Breadcrumb } from "@/components/store/listing/Breadcrumb";
import { ListingResults, ListingSkeleton, type SearchParams } from "@/components/store/listing/CategoryPage";
import { NoSearchResults } from "@/components/store/listing/NoSearchResults";
import { SearchForm } from "@/components/store/SearchForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("searchPage");
  // Result pages change with the catalog and the term: keep them out of search engines.
  return { title: t("title"), robots: { index: false, follow: true } };
}

/** Search results (S-04, J-03): /en/search?q=linen, with the same filters and sort as S-03. */
export default async function SearchPage({ searchParams }: PageProps<"/[locale]/search">) {
  const t = await getTranslations("searchPage");
  const breadcrumb = <Breadcrumb items={[{ label: t("title") }]} />;
  return (
    <Suspense fallback={<ListingSkeleton title={t("title")} breadcrumb={breadcrumb} />}>
      <SearchResults searchParams={searchParams} />
    </Suspense>
  );
}

async function SearchResults({ searchParams }: { searchParams: SearchParams }) {
  const [t, tSearch, departments] = await Promise.all([
    getTranslations("searchPage"),
    getTranslations("search"),
    getDepartments(),
  ]);
  const term = cleanTerm((await searchParams).q);
  const header = (
    <div className="flex flex-col gap-3">
      <Breadcrumb items={[{ label: t("title") }]} />
      <SearchForm variant="box" defaultValue={term} className="lg:max-w-xl" />
    </div>
  );

  // No term, or too short to search (FR-006): no search runs.
  if (!isSearchable(term)) {
    return (
      <div className="mx-auto max-w-page px-5 pb-12 lg:px-6">
        <div className="pt-4 lg:pt-8">{header}</div>
        <h1 className="m-0 mt-6 font-heading text-[26px] font-semibold lg:text-4xl">{t("title")}</h1>
        <p className="m-0 mt-2 text-[15px] leading-[1.7] text-muted">
          {term.length > 0 ? tSearch("tooShort") : t("prompt")}
        </p>
      </div>
    );
  }

  return (
    <ListingResults
      scope={{ kind: "search", term }}
      api={{ q: term }}
      keep={{ q: term }}
      searchParams={searchParams}
      title={t("resultsFor", { term })}
      breadcrumb={header}
      empty={<NoSearchResults term={term} departments={departments} />}
    />
  );
}

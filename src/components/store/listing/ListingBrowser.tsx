"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  activeFilterCount,
  clearFilters,
  parseListingQuery,
  queryKey,
  serializeListingQuery,
  type ListingQuery,
  type Sort,
} from "@/lib/listing";
import { routes } from "@/lib/routes";
import type { Listing, ListingFacets } from "@/server/listing";
import { Icon } from "@/components/ui/Icon";
import { ProductCard } from "@/components/store/ProductCard";
import { ActiveFilters } from "./ActiveFilters";
import { FilterPanel } from "./FilterPanel";
import { Pagination } from "./Pagination";
import { columns, productGrid, toolbar, toolbarControlsRow, toolbarTitleRow } from "./layout";

type Props = {
  /** what is listed, sent to /api/listing: { dept, cat } for a category, { q } for a search */
  scope: Record<string, string>;
  /** URL parameters that belong to the page and must survive filter changes, e.g. { q } */
  keep?: Record<string, string>;
  title: string;
  breadcrumb: ReactNode;
  facets: ListingFacets;
  /** results the server rendered for the URL the page was opened with */
  initial: { key: string; listing: Listing };
  /** shown instead of the generic message when nothing is listed and no filter is on */
  empty?: ReactNode;
};

async function fetchListing(scope: Record<string, string>, key: string, signal: AbortSignal): Promise<Listing> {
  const params = new URLSearchParams(key);
  for (const [name, value] of Object.entries(scope)) params.set(name, value);
  const res = await fetch(`/api/listing?${params}`, { signal });
  if (!res.ok) throw new Error(`listing ${res.status}`);
  return res.json();
}

/**
 * Category (S-03, J-02) and search results (S-04, J-03) body: count, filters, sort, chips,
 * grid and pages.
 *
 * The URL is the state: every change pushes a new URL (so Back works and links can be shared),
 * then the results for it are fetched. While they load the old results stay, dimmed; if the
 * request fails they stay with an inline error and Retry.
 */
export function ListingBrowser({ scope, keep, title, breadcrumb, facets, initial, empty }: Props) {
  const t = useTranslations("listing");
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlQuery = useMemo(() => parseListingQuery(searchParams), [searchParams]);
  // The URL reaches useSearchParams a moment after pushState. Until it does, show the choice
  // just made, so a ticked box doesn't flick back to unticked.
  const [picked, setPicked] = useState<{ from: URLSearchParams; query: ListingQuery } | null>(null);
  const query = picked && picked.from === searchParams ? picked.query : urlQuery;
  const key = queryKey(query);
  // Back or Forward pressed before that moment: the URL never reached useSearchParams, so the
  // choice would stay on screen for a URL that no longer has it. Go by the URL again.
  useEffect(() => {
    const onPop = () => setPicked(null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const [shown, setShown] = useState(initial);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const cache = useRef(new Map<string, Listing>());

  // The server rendered new results (e.g. a menu link to this page): show them.
  const [serverKey, setServerKey] = useState(initial.key);
  if (initial.key !== serverKey) {
    setServerKey(initial.key);
    setShown(initial);
  }

  useEffect(() => {
    if (key === shown.key) return;
    const ctrl = new AbortController();
    const hit = key === initial.key ? initial.listing : cache.current.get(key);
    (hit ? Promise.resolve(hit) : fetchListing(scope, key, ctrl.signal))
      .then((listing) => {
        if (ctrl.signal.aborted) return;
        cache.current.set(key, listing);
        setShown({ key, listing });
        setFailedKey(null);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setFailedKey(key);
      });
    return () => ctrl.abort();
    // scope is fixed for the life of this component (pages key it by scope)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt, shown.key, initial]);

  const failed = failedKey === key && key !== shown.key;
  const pending = key !== shown.key && !failed;
  const { listing } = shown;
  const shownQuery = useMemo(() => parseListingQuery(new URLSearchParams(shown.key)), [shown.key]);

  const resultsRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDialogElement>(null);
  const hrefFor = (q: ListingQuery) => {
    const params = new URLSearchParams(keep);
    for (const [name, value] of serializeListingQuery(q)) params.append(name, value);
    const qs = params.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };
  const go = (next: ListingQuery, scroll = false) => {
    setPicked({ from: searchParams, query: next });
    window.history.pushState(null, "", hrefFor(next));
    if (scroll) resultsRef.current?.scrollIntoView({ block: "start" });
  };
  const filters = activeFilterCount(query);
  const titleId = useId();

  return (
    <div className="mx-auto max-w-page px-5 pb-4 lg:px-6">
      <div className="pt-4 lg:pt-8">{breadcrumb}</div>
      <div className={toolbar}>
        <div className={toolbarTitleRow}>
          <h1 id={titleId} className="m-0 min-w-0 font-heading text-[26px] font-semibold lg:text-4xl">
            {title}
          </h1>
          <span data-testid="listing-count" className="shrink-0 text-sm text-muted lg:ms-auto lg:text-base">
            {t("count", { count: listing.total })}
          </span>
        </div>
        <div className={toolbarControlsRow}>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => sheetRef.current?.showModal()}
            className="flex h-11 items-center justify-center gap-2 rounded-control border border-ink bg-surface text-sm font-semibold text-ink hover:bg-ink hover:text-white lg:hidden"
          >
            <Icon name="filter" size={18} />
            {filters > 0 ? t("filterWithCount", { count: filters }) : t("filter")}
          </button>
          <SortSelect value={query.sort} onChange={(sort) => go({ ...query, sort, page: 1 })} />
        </div>
      </div>

      <div className={columns}>
        <aside aria-label={t("filters")} className="hidden lg:block">
          <FilterPanel facets={facets} query={query} onChange={(q) => go(q)} />
        </aside>

        <div className="min-w-0">
          <div className="pb-3.5 empty:hidden">
            <ActiveFilters facets={facets} query={query} onChange={(q) => go(q)} />
          </div>

          {failed && (
            <div
              role="alert"
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-control bg-warn-soft px-4 py-3 text-sm text-warn-ink"
            >
              <span>{t("error")}</span>
              <button
                type="button"
                onClick={() => {
                  setFailedKey(null);
                  setAttempt((a) => a + 1);
                }}
                className="flex h-11 items-center gap-2 rounded-control border border-warn-ink bg-transparent px-4 font-semibold text-warn-ink hover:bg-warn-ink hover:text-white"
              >
                <Icon name="refresh" size={18} />
                {t("retry")}
              </button>
            </div>
          )}

          <p aria-live="polite" className="sr-only">
            {pending ? t("updating") : t("count", { count: listing.total })}
          </p>

          <div
            ref={resultsRef}
            aria-busy={pending}
            className={`scroll-mt-4 transition-opacity duration-200 ${pending ? "opacity-60" : ""}`}
          >
            {listing.total === 0 ? (
              activeFilterCount(shownQuery) === 0 && empty ? (
                empty
              ) : (
                <EmptyState filtered={activeFilterCount(shownQuery) > 0} onClear={() => go(clearFilters(query))} />
              )
            ) : (
              <>
                <ul
                  aria-labelledby={titleId}
                  className={productGrid}
                >
                  {listing.items.map((p, i) => (
                    <li key={p.id}>
                      <ProductCard
                        product={p}
                        index={i}
                        sizes="(min-width: 1024px) 300px, 50vw"
                        priority={i < 2 && listing.page === 1}
                      />
                    </li>
                  ))}
                </ul>
                <Pagination
                  page={listing.page}
                  pageCount={listing.pageCount}
                  hrefFor={(page) => hrefFor({ ...shownQuery, page })}
                  onSelect={(page) => go({ ...shownQuery, page }, true)}
                />
              </>
            )}
          </div>
        </div>
      </div>

      <FilterSheet ref={sheetRef} total={listing.total} pending={pending}>
        <FilterPanel facets={facets} query={query} onChange={(q) => go(q)} />
      </FilterSheet>
    </div>
  );
}

function SortSelect({ value, onChange }: { value: Sort; onChange: (sort: Sort) => void }) {
  const t = useTranslations("listing");
  const id = useId();
  const labels: Record<Sort, string> = {
    newest: t("sortNewest"),
    "price-asc": t("sortPriceAsc"),
    "price-desc": t("sortPriceDesc"),
  };
  return (
    <div className="relative flex lg:w-64">
      <label htmlFor={id} className="sr-only">
        {t("sortBy")}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as Sort)}
        className="h-11 w-full cursor-pointer appearance-none rounded-control border border-field bg-surface ps-3 pe-9 text-sm text-ink hover:border-ink"
      >
        {(Object.keys(labels) as Sort[]).map((s) => (
          <option key={s} value={s}>
            {labels[s]}
          </option>
        ))}
      </select>
      <Icon name="chevronDown" size={18} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2" />
    </div>
  );
}

function EmptyState({ filtered, onClear }: { filtered: boolean; onClear: () => void }) {
  const t = useTranslations("listing");
  return (
    <div className="flex flex-col items-center gap-3 rounded-card bg-surface px-5 py-12 text-center">
      <h2 className="m-0 font-heading text-xl font-semibold">{filtered ? t("emptyTitle") : t("noProductsTitle")}</h2>
      <p className="m-0 max-w-md text-[15px] leading-[1.7] text-muted">
        {filtered ? t("emptyText") : t("noProductsText")}
      </p>
      {filtered ? (
        <button
          type="button"
          onClick={onClear}
          className="mt-2 h-12 rounded-control border-0 bg-ink px-7 text-[15px] font-semibold text-white hover:bg-ink-soft"
        >
          {t("clearFilters")}
        </button>
      ) : (
        <Link
          href={routes.home}
          className="mt-2 inline-flex h-12 items-center rounded-control bg-ink px-7 text-[15px] font-semibold text-white no-underline hover:bg-ink-soft hover:text-white"
        >
          {t("home")}
        </Link>
      )}
    </div>
  );
}

/** Mobile filter sheet: slides up from the bottom; results update behind it as filters change. */
function FilterSheet({
  ref,
  total,
  pending,
  children,
}: {
  ref: React.Ref<HTMLDialogElement>;
  total: number;
  pending: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("listing");
  const close = (e: React.MouseEvent) => (e.currentTarget.closest("dialog") as HTMLDialogElement | null)?.close();
  return (
    <dialog
      ref={ref}
      aria-label={t("filters")}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="m-0 mt-auto max-h-[88dvh] w-full max-w-none rounded-t-card bg-surface p-0 text-ink backdrop:bg-ink/40 lg:hidden"
    >
      <div className="flex max-h-[88dvh] flex-col">
        <div className="flex items-center justify-between border-b border-line py-2 ps-5 pe-2">
          <h2 className="m-0 font-heading text-lg font-semibold">{t("filters")}</h2>
          <button
            type="button"
            aria-label={t("closeFilters")}
            onClick={close}
            className="flex h-11 w-11 items-center justify-center border-0 bg-transparent text-ink hover:text-accent"
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
        <div className="border-t border-line px-5 py-3">
          <button
            type="button"
            onClick={close}
            className="h-12 w-full rounded-control border-0 bg-ink text-[15px] font-semibold text-white hover:bg-ink-soft"
          >
            {pending ? t("updating") : t("showItems", { count: total })}
          </button>
        </div>
      </div>
    </dialog>
  );
}

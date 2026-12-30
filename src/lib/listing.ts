/**
 * Category listing query (FR-004, FR-005), shared by the server page, the API route and the
 * browser. The URL is the source of truth: ?size=M&size=L&colour=beige&min=500&max=1000&sub=dresses
 * &sort=price-asc&page=2. Prices in the URL are whole EGP; the database stores piastres.
 */

export const PAGE_SIZE = 12;

export const SORTS = ["newest", "price-asc", "price-desc"] as const;
export type Sort = (typeof SORTS)[number];

export type ListingQuery = {
  sizes: string[];
  /** colour keys, see colourKey() */
  colours: string[];
  /** subcategory slugs (department pages only) */
  subs: string[];
  /** whole EGP */
  min: number | null;
  max: number | null;
  sort: Sort;
  page: number;
};

export const emptyQuery: ListingQuery = { sizes: [], colours: [], subs: [], min: null, max: null, sort: "newest", page: 1 };

type Params = URLSearchParams | Record<string, string | string[] | undefined>;

const MAX_VALUES = 20;
const MAX_PRICE = 1_000_000;

function getAll(params: Params, name: string): string[] {
  const raw = params instanceof URLSearchParams ? params.getAll(name) : [params[name] ?? []].flat();
  const clean = raw.map((v) => v.trim()).filter((v) => v.length > 0 && v.length <= 40);
  return [...new Set(clean)].slice(0, MAX_VALUES).sort();
}

function getOne(params: Params, name: string): string | undefined {
  return getAll(params, name)[0];
}

function toPrice(value: string | undefined): number | null {
  if (!value || !/^\d{1,7}$/.test(value)) return null;
  return Math.min(Number(value), MAX_PRICE);
}

/** Reads a query from the URL. Anything invalid is dropped rather than failing the page. */
export function parseListingQuery(params: Params): ListingQuery {
  let min = toPrice(getOne(params, "min"));
  let max = toPrice(getOne(params, "max"));
  if (min !== null && max !== null && min > max) [min, max] = [max, min];

  const sort = getOne(params, "sort");
  const page = Number(getOne(params, "page"));

  return {
    sizes: getAll(params, "size"),
    colours: getAll(params, "colour"),
    subs: getAll(params, "sub"),
    min,
    max,
    sort: SORTS.includes(sort as Sort) ? (sort as Sort) : "newest",
    page: Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1,
  };
}

/** Canonical URL form: fixed key order, sorted values, defaults left out. */
export function serializeListingQuery(q: ListingQuery): URLSearchParams {
  const out = new URLSearchParams();
  for (const s of [...q.subs].sort()) out.append("sub", s);
  for (const s of [...q.sizes].sort()) out.append("size", s);
  for (const c of [...q.colours].sort()) out.append("colour", c);
  if (q.min !== null) out.set("min", String(q.min));
  if (q.max !== null) out.set("max", String(q.max));
  if (q.sort !== "newest") out.set("sort", q.sort);
  if (q.page > 1) out.set("page", String(q.page));
  return out;
}

export const queryKey = (q: ListingQuery) => serializeListingQuery(q).toString();

/** Number of active filters (sort and page are not filters). */
export function activeFilterCount(q: ListingQuery): number {
  return q.sizes.length + q.colours.length + q.subs.length + (q.min !== null || q.max !== null ? 1 : 0);
}

export function clearFilters(q: ListingQuery): ListingQuery {
  return { ...emptyQuery, sort: q.sort };
}

/** Adds or removes a value; any filter change goes back to page 1. */
export function toggle(q: ListingQuery, field: "sizes" | "colours" | "subs", value: string): ListingQuery {
  const list = q[field].includes(value) ? q[field].filter((v) => v !== value) : [...q[field], value];
  return { ...q, [field]: list.sort(), page: 1 };
}

/** Stable URL key for a colour name: "Blue stripe" → "blue-stripe". */
export function colourKey(colourEn: string): string {
  return colourEn
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function pageCount(total: number, pageSize = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/** Page links to show: first, last, and the pages next to the current one, with gaps as null. */
export function pageWindow(current: number, count: number): (number | null)[] {
  const pages = new Set([1, count, current - 1, current, current + 1].filter((p) => p >= 1 && p <= count));
  const sorted = [...pages].sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(null);
    out.push(p);
  });
  return out;
}

/** Usual clothing size order; sizes not listed keep their stored order after these. */
const KNOWN_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL", "3M", "6M", "9M", "12M", "2Y", "4Y", "6Y", "8Y", "10Y", "12Y", "14Y"];
export function compareSizes(a: string, b: string): number {
  const ia = KNOWN_SIZES.indexOf(a);
  const ib = KNOWN_SIZES.indexOf(b);
  if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  return a.localeCompare(b);
}

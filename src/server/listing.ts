import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import {
  colourKey,
  compareSizes,
  PAGE_SIZE,
  pageCount,
  type ListingQuery,
} from "@/lib/listing";
import { FOLD_FROM, FOLD_TO, searchWords, wordPattern } from "@/lib/search";
import { db } from "./db";
import { cardSelect, getDepartments, toCard, type Localized, type ProductCardData } from "./catalog";

type Node = { id: number; slug: string; name: Localized };

/** Where a category page sits: department, optional subcategory, and the category ids it lists. */
export type CategoryPath = {
  department: Node;
  category: Node | null;
  /** the department's subcategories, offered as a filter on the department page */
  children: Node[];
  categoryIds: number[];
};

/** Resolves /c/women or /c/women/dresses. Null when the category doesn't exist or is hidden. */
export async function getCategoryPath(deptSlug: string, catSlug?: string): Promise<CategoryPath | null> {
  const dept = (await getDepartments()).find((d) => d.slug === deptSlug);
  if (!dept) return null;
  const department = { id: dept.id, slug: dept.slug, name: dept.name };
  if (!catSlug) {
    return { department, category: null, children: dept.children, categoryIds: [dept.id, ...dept.children.map((c) => c.id)] };
  }
  const category = dept.children.find((c) => c.slug === catSlug);
  if (!category) return null;
  return { department, category, children: dept.children, categoryIds: [category.id] };
}

/** What a listing shows: a category (S-03) or the results of a search (S-04). */
export type ListingScope = { kind: "category"; path: CategoryPath } | { kind: "search"; term: string };

/**
 * Ids of published products whose name, description, category, department or colours contain every
 * word of the term, in either language (FR-006). Arabic letter variants are folded on both
 * sides, so spelling differences such as أ/ا or ة/ه don't matter.
 */
export async function searchProductIds(term: string): Promise<number[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("products", "categories");

  const words = searchWords(term);
  if (words.length === 0) return [];
  const haystack = Prisma.sql`translate(lower(concat_ws(' ',
    p.name_en, p.name_ar, p.description_en, p.description_ar,
    c.name_en, c.name_ar, d.name_en, d.name_ar, v.colours)), ${FOLD_FROM}, ${FOLD_TO})`;
  const conditions = words.map((w) => Prisma.sql`${haystack} ~ ${wordPattern(w)}`);

  // Colour names are searched too, so "black dress" or "فستان أسود" work.
  const rows = await db.$queryRaw<{ id: number }[]>`
    SELECT p.id FROM products p
    JOIN categories c ON c.id = p.category_id
    LEFT JOIN categories d ON d.id = c.parent_id
    LEFT JOIN LATERAL (
      SELECT string_agg(DISTINCT x.colour_en || ' ' || x.colour_ar, ' ') AS colours
      FROM variants x WHERE x.product_id = p.id
    ) v ON true
    WHERE p.status = 'published' AND c.is_active AND (d.id IS NULL OR d.is_active)
      AND ${Prisma.join(conditions, " AND ")}`;
  return rows.map((r) => r.id);
}

async function scopeWhere(scope: ListingScope): Promise<Prisma.ProductWhereInput> {
  if (scope.kind === "category") return { status: "published", categoryId: { in: scope.path.categoryIds } };
  return { status: "published", id: { in: await searchProductIds(scope.term) } };
}

export type ListingFacets = {
  sizes: string[];
  colours: { key: string; name: Localized; hex: string }[];
  /** "Category" filter: a department's subcategories, or the categories search results fall in */
  subcategories: { key: string; id: number; name: Localized }[];
  /** cheapest and dearest published price in scope, piastres */
  price: { min: number; max: number } | null;
};

/** Filter options for a listing: only sizes, colours and categories its products actually have. */
export async function getListingFacets(scope: ListingScope): Promise<ListingFacets> {
  "use cache";
  cacheLife("minutes");
  cacheTag("products", "categories");

  const inScope = await scopeWhere(scope);
  const [variants, price, perCategory] = await Promise.all([
    db.variant.findMany({
      where: { product: inScope },
      select: { size: true, colourEn: true, colourAr: true, colourHex: true },
    }),
    db.product.aggregate({ where: inScope, _min: { price: true }, _max: { price: true } }),
    db.product.groupBy({ by: ["categoryId"], where: inScope, _count: { _all: true } }),
  ]);

  const sizes = [...new Set(variants.map((v) => v.size))].sort(compareSizes);

  const colours = new Map<string, ListingFacets["colours"][number]>();
  for (const v of variants) {
    const key = colourKey(v.colourEn);
    if (key && !colours.has(key)) colours.set(key, { key, name: { ar: v.colourAr, en: v.colourEn }, hex: v.colourHex });
  }

  const withProducts = new Set(perCategory.map((c) => c.categoryId));
  let subcategories: ListingFacets["subcategories"] = [];
  if (scope.kind === "category" && !scope.path.category) {
    subcategories = scope.path.children
      .filter((c) => withProducts.has(c.id))
      .map((c) => ({ key: c.slug, id: c.id, name: c.name }));
  } else if (scope.kind === "search") {
    // Keyed "department.subcategory" (slugs are only unique within a department).
    for (const d of await getDepartments()) {
      for (const c of d.children) {
        if (!withProducts.has(c.id)) continue;
        subcategories.push({
          key: `${d.slug}.${c.slug}`,
          id: c.id,
          name: { ar: `${c.name.ar} · ${d.name.ar}`, en: `${c.name.en} · ${d.name.en}` },
        });
      }
    }
  }

  return {
    sizes,
    colours: [...colours.values()].sort((a, b) => a.name.en.localeCompare(b.name.en)),
    subcategories,
    price: price._min.price !== null && price._max.price !== null ? { min: price._min.price, max: price._max.price } : null,
  };
}

export type Listing = {
  items: ProductCardData[];
  total: number;
  /** the page actually shown (a page past the end shows the last page) */
  page: number;
  pageCount: number;
};

/**
 * One page of products (FR-004, FR-005). Size and colour filters only match variants that are
 * in stock, and a product must have one variant matching both at once.
 */
export async function getListing(scope: ListingScope, query: ListingQuery): Promise<Listing> {
  "use cache";
  cacheLife("minutes");
  cacheTag("products");

  const [base, facets] = await Promise.all([scopeWhere(scope), getListingFacets(scope)]);
  // Only values this listing offers; anything else in the URL is ignored.
  const sizes = query.sizes.filter((s) => facets.sizes.includes(s));
  const colourNames = facets.colours.filter((c) => query.colours.includes(c.key)).map((c) => c.name.en);
  const subIds = facets.subcategories.filter((s) => query.subs.includes(s.key)).map((s) => s.id);

  const where: Prisma.ProductWhereInput = {
    ...base,
    ...(subIds.length > 0 && { AND: [{ categoryId: { in: subIds } }] }),
    price: {
      ...(query.min !== null && { gte: query.min * 100 }),
      ...(query.max !== null && { lte: query.max * 100 }),
    },
    ...((sizes.length > 0 || colourNames.length > 0) && {
      variants: {
        some: {
          ...(sizes.length > 0 && { size: { in: sizes } }),
          ...(colourNames.length > 0 && { colourEn: { in: colourNames } }),
          stockOnHand: { gt: db.variant.fields.stockReserved },
        },
      },
    }),
  };

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    query.sort === "price-asc"
      ? [{ price: "asc" }, { id: "asc" }]
      : query.sort === "price-desc"
        ? [{ price: "desc" }, { id: "desc" }]
        : [{ createdAt: "desc" }, { id: "desc" }];

  const total = await db.product.count({ where });
  const pages = pageCount(total);
  const page = Math.min(query.page, pages);
  const rows = await db.product.findMany({
    where,
    orderBy,
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: cardSelect,
  });

  return { items: rows.map(toCard), total, page, pageCount: pages };
}

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import {
  colourKey,
  compareSizes,
  PAGE_SIZE,
  pageCount,
  type ListingQuery,
} from "@/lib/listing";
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

export type ListingFacets = {
  sizes: string[];
  colours: { key: string; name: Localized; hex: string }[];
  subcategories: { slug: string; name: Localized }[];
  /** cheapest and dearest published price in this category, piastres */
  price: { min: number; max: number } | null;
};

/** Filter options for one category: only sizes, colours and subcategories it actually has. */
export async function getListingFacets(path: CategoryPath): Promise<ListingFacets> {
  "use cache";
  cacheLife("minutes");
  cacheTag("products", "categories");

  const inScope: Prisma.ProductWhereInput = { status: "published", categoryId: { in: path.categoryIds } };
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
  const subcategories = path.category
    ? []
    : path.children.filter((c) => withProducts.has(c.id)).map((c) => ({ slug: c.slug, name: c.name }));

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
 * One page of products for a category (FR-004, FR-005). Size and colour filters only match
 * variants that are in stock, and a product must have one variant matching both at once.
 */
export async function getListing(path: CategoryPath, query: ListingQuery): Promise<Listing> {
  "use cache";
  cacheLife("minutes");
  cacheTag("products");

  const facets = await getListingFacets(path);
  // Only values this category offers; anything else in the URL is ignored.
  const sizes = query.sizes.filter((s) => facets.sizes.includes(s));
  const colourNames = facets.colours.filter((c) => query.colours.includes(c.key)).map((c) => c.name.en);
  const subIds = path.children.filter((c) => query.subs.includes(c.slug)).map((c) => c.id);
  const categoryIds = !path.category && subIds.length > 0 ? subIds : path.categoryIds;

  const where: Prisma.ProductWhereInput = {
    status: "published",
    categoryId: { in: categoryIds },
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

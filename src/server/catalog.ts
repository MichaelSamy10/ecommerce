import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "./db";

/** Both languages are returned so one cache entry serves /ar and /en. */
export type Localized = { ar: string; en: string };

export type ProductCardData = {
  id: number;
  slug: string;
  name: Localized;
  price: number;
  compareAtPrice: number | null;
  image: { url: string; alt: Localized } | null;
  soldOut: boolean;
};

export type Department = {
  id: number;
  slug: string;
  name: Localized;
  imageUrl: string | null;
  children: { id: number; slug: string; name: Localized }[];
};

export const cardSelect = {
  id: true,
  slug: true,
  nameAr: true,
  nameEn: true,
  price: true,
  compareAtPrice: true,
  images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true, altAr: true, altEn: true } },
  variants: { select: { stockOnHand: true, stockReserved: true } },
} as const;

type CardRow = {
  id: number;
  slug: string;
  nameAr: string;
  nameEn: string;
  price: number;
  compareAtPrice: number | null;
  images: { url: string; altAr: string; altEn: string }[];
  variants: { stockOnHand: number; stockReserved: number }[];
};

export function toCard(p: CardRow): ProductCardData {
  const img = p.images[0];
  return {
    id: p.id,
    slug: p.slug,
    name: { ar: p.nameAr, en: p.nameEn },
    price: p.price,
    compareAtPrice: p.compareAtPrice && p.compareAtPrice > p.price ? p.compareAtPrice : null,
    image: img ? { url: img.url, alt: { ar: img.altAr, en: img.altEn } } : null,
    soldOut: !p.variants.some((v) => v.stockOnHand - v.stockReserved > 0),
  };
}

/** Departments (Women, Men, Kids) with their active subcategories, for menus and home tiles. */
export async function getDepartments(): Promise<Department[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("categories");

  const rows = await db.category.findMany({
    where: { parentId: null, isActive: true },
    orderBy: { sortOrder: "asc" },
    include: { children: { where: { isActive: true }, orderBy: { sortOrder: "asc" } } },
  });
  return rows.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: { ar: c.nameAr, en: c.nameEn },
    imageUrl: c.imageUrl,
    children: c.children.map((s) => ({ id: s.id, slug: s.slug, name: { ar: s.nameAr, en: s.nameEn } })),
  }));
}

/** FR-004: latest 12 published products. */
export async function getNewArrivals(limit = 12): Promise<ProductCardData[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("products");

  const rows = await db.product.findMany({
    where: { status: "published" },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: cardSelect,
  });
  return rows.map(toCard);
}

/** FR-004: published products with the most units sold in the last 30 days. */
export async function getBestSellers(limit = 4): Promise<ProductCardData[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("products", "orders");

  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const sold = await db.orderItem.groupBy({
    by: ["productId"],
    where: {
      productId: { not: null },
      order: { placedAt: { gte: since }, status: { notIn: ["cancelled", "payment_pending"] } },
    },
    _sum: { quantity: true },
    orderBy: { _sum: { quantity: "desc" } },
    take: limit * 2, // headroom for products unpublished since
  });
  const ids = sold.map((s) => s.productId!).filter(Boolean);
  if (ids.length === 0) return [];

  const rows = await db.product.findMany({
    where: { id: { in: ids }, status: "published" },
    select: cardSelect,
  });
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids
    .map((id) => byId.get(id))
    .filter((r): r is CardRow => !!r)
    .slice(0, limit)
    .map(toCard);
}

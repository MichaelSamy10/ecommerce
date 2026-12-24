import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { z } from "zod";
import { colourKey } from "@/lib/listing";
import { availableUnits } from "@/lib/stock";
import { db } from "./db";
import type { Localized } from "./catalog";

export type SizeChartData = {
  /** measurement keys, e.g. ["bust", "waist", "hips"], translated in sizeGuide.columns */
  columns: string[];
  rows: { size: string; values: number[] }[];
};

export type ProductColour = { key: string; name: Localized; hex: string };

export type ProductVariant = {
  id: number;
  colour: string; // ProductColour.key
  size: string;
  available: number;
};

export type ProductDetail = {
  id: number;
  slug: string;
  name: Localized;
  description: Localized;
  materialCare: Localized;
  price: number;
  compareAtPrice: number | null;
  isFinalSale: boolean;
  department: { slug: string; name: Localized };
  category: { slug: string; name: Localized } | null;
  /** every photo, in order; `colour` is the ProductColour.key the photo shows, if any */
  images: { url: string; alt: Localized; colour: string | null }[];
  colours: ProductColour[];
  sizes: string[];
  variants: ProductVariant[];
  sizeChart: SizeChartData | null;
};

/** `unavailable`: the product exists but is unpublished or its category is hidden (S-24). */
export type ProductLookup = { kind: "found"; product: ProductDetail } | { kind: "unavailable" } | null;

const sizeChartSchema = z.object({
  columns: z.array(z.string()).min(1),
  rows: z.array(z.object({ size: z.string(), values: z.array(z.number()) })),
});

/**
 * Everything the product page shows (S-05), in both languages. Stock is cached for a minute at
 * most; adding to the cart always rechecks it.
 */
export async function getProduct(slug: string): Promise<ProductLookup> {
  "use cache";
  cacheLife("minutes");
  cacheTag("products", `product:${slug}`, "categories");

  const p = await db.product.findUnique({
    where: { slug },
    include: {
      category: { include: { parent: true } },
      images: { orderBy: { sortOrder: "asc" } },
      variants: { orderBy: [{ colourOrder: "asc" }, { sizeOrder: "asc" }] },
    },
  });
  if (!p) return null;
  const dept = p.category.parent ?? p.category;
  if (p.status !== "published" || !p.category.isActive || !dept.isActive) return { kind: "unavailable" };

  const chartRow = p.productType
    ? await db.sizeChart.findUnique({ where: { productType: p.productType } })
    : null;
  const chart = chartRow ? sizeChartSchema.safeParse(chartRow.rows) : null;

  const colours = new Map<string, ProductColour>();
  const sizes: string[] = [];
  for (const v of p.variants) {
    const key = colourKey(v.colourEn);
    if (!colours.has(key)) colours.set(key, { key, name: { ar: v.colourAr, en: v.colourEn }, hex: v.colourHex });
    if (!sizes.includes(v.size)) sizes.push(v.size);
  }
  // Sizes keep the admin's order (size_order), whichever colour lists them first.
  const sizeOrder = new Map(p.variants.map((v) => [v.size, v.sizeOrder]));
  sizes.sort((a, b) => sizeOrder.get(a)! - sizeOrder.get(b)!);

  return {
    kind: "found",
    product: {
      id: p.id,
      slug: p.slug,
      name: { ar: p.nameAr, en: p.nameEn },
      description: { ar: p.descriptionAr, en: p.descriptionEn },
      materialCare: { ar: p.materialCareAr, en: p.materialCareEn },
      price: p.price,
      compareAtPrice: p.compareAtPrice && p.compareAtPrice > p.price ? p.compareAtPrice : null,
      isFinalSale: p.isFinalSale,
      department: { slug: dept.slug, name: { ar: dept.nameAr, en: dept.nameEn } },
      category: p.category.parent
        ? { slug: p.category.slug, name: { ar: p.category.nameAr, en: p.category.nameEn } }
        : null,
      images: p.images.map((i) => ({
        url: i.url,
        alt: { ar: i.altAr, en: i.altEn },
        colour: i.colourEn ? colourKey(i.colourEn) : null,
      })),
      colours: [...colours.values()],
      sizes,
      variants: p.variants.map((v) => ({
        id: v.id,
        colour: colourKey(v.colourEn),
        size: v.size,
        available: availableUnits(v),
      })),
      sizeChart: chart?.success ? chart.data : null,
    },
  };
}

/** Published product slugs, for prerendering product pages. */
export async function getPublishedProductSlugs(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("products");
  const rows = await db.product.findMany({ where: { status: "published" }, select: { slug: true } });
  return rows.map((r) => r.slug);
}

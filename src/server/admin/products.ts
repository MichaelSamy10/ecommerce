import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { colourKey } from "@/lib/listing";
import { formatAmount } from "@/lib/money";
import type { ProductInput } from "@/lib/product-form";
import { availableUnits, LOW_STOCK } from "@/lib/stock";
import type { Localized } from "../catalog";
import { db } from "../db";

export const ADMIN_PAGE_SIZE = 50;

export type AdminProductRow = {
  id: number;
  name: Localized;
  category: Localized;
  price: number;
  image: string | null;
  /** units left to sell, all colours and sizes together */
  stock: number;
  low: boolean;
  published: boolean;
};

export type ProductFilters = { q: string; category: number | null; status: "draft" | "published" | null; stock: "low" | "out" | null; page: number };

/** Products for the list (S-28), newest first. */
export async function listProducts(f: ProductFilters): Promise<{ rows: AdminProductRow[]; pages: number; any: boolean }> {
  const and: Prisma.ProductWhereInput[] = [];
  if (f.q) {
    const contains = { contains: f.q, mode: "insensitive" as const };
    and.push({ OR: [{ nameEn: contains }, { nameAr: contains }, { variants: { some: { sku: contains } } }] });
  }
  if (f.category) and.push({ OR: [{ categoryId: f.category }, { category: { parentId: f.category } }] });
  if (f.status) and.push({ status: f.status });
  if (f.stock) {
    const left = Prisma.sql`stock_on_hand - stock_reserved`;
    const rows = await db.$queryRaw<{ id: number }[]>`
      SELECT product_id AS id FROM variants GROUP BY product_id
      HAVING ${f.stock === "low" ? Prisma.sql`min(${left}) <= ${LOW_STOCK}` : Prisma.sql`max(${left}) <= 0`}`;
    and.push({ id: { in: rows.map((r) => r.id) } });
  }
  const where = { AND: and };
  const [count, any, products] = await Promise.all([
    db.product.count({ where }),
    db.product.findFirst({ select: { id: true } }),
    db.product.findMany({
      where,
      orderBy: { id: "desc" },
      skip: (f.page - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      include: { category: { include: { parent: true } }, variants: true, images: { orderBy: { sortOrder: "asc" }, take: 1 } },
    }),
  ]);
  return {
    any: any !== null,
    pages: Math.max(1, Math.ceil(count / ADMIN_PAGE_SIZE)),
    rows: products.map((p) => ({
      id: p.id,
      name: { ar: p.nameAr || p.nameEn, en: p.nameEn || p.nameAr },
      category: categoryName(p.category),
      price: p.price,
      image: p.images[0]?.url ?? null,
      stock: p.variants.reduce((n, v) => n + availableUnits(v), 0),
      low: p.variants.some((v) => availableUnits(v) <= LOW_STOCK),
      published: p.status === "published",
    })),
  };
}

type CategoryRow = { nameAr: string; nameEn: string; parent?: { nameAr: string; nameEn: string } | null };
const categoryName = (c: CategoryRow): Localized =>
  c.parent ? { ar: `${c.parent.nameAr} · ${c.nameAr}`, en: `${c.parent.nameEn} · ${c.nameEn}` } : { ar: c.nameAr, en: c.nameEn };

export type EditorOptions = { categories: { id: number; name: Localized; children: { id: number; name: Localized }[] }[]; productTypes: string[] };

/** Choices for the filters and the editor. */
export async function getEditorOptions(): Promise<EditorOptions> {
  const [departments, charts] = await Promise.all([
    db.category.findMany({ where: { parentId: null }, orderBy: { sortOrder: "asc" }, include: { children: { orderBy: { sortOrder: "asc" } } } }),
    db.sizeChart.findMany({ select: { productType: true }, orderBy: { productType: "asc" } }),
  ]);
  const name = (c: { nameAr: string; nameEn: string }) => ({ ar: c.nameAr, en: c.nameEn });
  return {
    categories: departments.map((d) => ({ id: d.id, name: name(d), children: d.children.map((c) => ({ id: c.id, name: name(c) })) })),
    productTypes: charts.map((c) => c.productType),
  };
}

export type EditableProduct = { id: number; version: string; published: boolean; slug: string; input: ProductInput };

/** A product as the editor holds it (S-29). */
export async function getProductForEdit(id: number): Promise<EditableProduct | null> {
  const p = await db.product.findUnique({
    where: { id },
    include: { images: { orderBy: { sortOrder: "asc" } }, variants: { orderBy: [{ colourOrder: "asc" }, { sizeOrder: "asc" }] } },
  });
  if (!p) return null;
  const amount = (n: number | null) => (n ? formatAmount(n).replaceAll(",", "") : "");
  const colours = new Map(p.variants.map((v) => [colourKey(v.colourEn), { key: colourKey(v.colourEn), nameEn: v.colourEn, nameAr: v.colourAr, hex: v.colourHex }]));
  return {
    id: p.id,
    version: p.updatedAt.toISOString(),
    published: p.status === "published",
    slug: p.slug,
    input: {
      nameEn: p.nameEn, nameAr: p.nameAr, descriptionEn: p.descriptionEn, descriptionAr: p.descriptionAr, materialCareEn: p.materialCareEn, materialCareAr: p.materialCareAr,
      categoryId: p.categoryId,
      productType: p.productType,
      price: amount(p.price),
      compareAt: amount(p.compareAtPrice),
      isFinalSale: p.isFinalSale,
      photos: p.images.map((i) => ({ url: i.url, colour: i.colourEn && colours.has(colourKey(i.colourEn)) ? colourKey(i.colourEn) : null })),
      colours: [...colours.values()],
      sizes: [...new Set([...p.variants].sort((a, b) => a.sizeOrder - b.sizeOrder).map((v) => v.size))],
      variants: p.variants.map((v) => ({ id: v.id, colour: colourKey(v.colourEn), size: v.size, sku: v.sku, stock: String(v.stockOnHand), stockBefore: v.stockOnHand })),
    },
  };
}

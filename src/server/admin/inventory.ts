import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { availableUnits, LOW_STOCK } from "@/lib/stock";
import type { Localized } from "../catalog";
import { db } from "../db";
import { ADMIN_PAGE_SIZE } from "./products";

export type StockRow = {
  id: number;
  productId: number;
  name: Localized;
  published: boolean;
  colour: Localized;
  size: string;
  sku: string;
  onHand: number;
  /** in orders that haven't shipped yet */
  reserved: number;
  available: number;
  low: boolean;
};

/** Every colour and size with its stock (S-30, FR-029). `low`: those on the store with 5 or fewer left to sell, as the dashboard counts them. */
export async function listStock({ q, low, page }: { q: string; low: boolean; page: number }): Promise<{ rows: StockRow[]; pages: number }> {
  const and: Prisma.VariantWhereInput[] = [];
  if (q) {
    const contains = { contains: q, mode: "insensitive" as const };
    and.push({ OR: [{ sku: contains }, { product: { OR: [{ nameEn: contains }, { nameAr: contains }] } }] });
  }
  if (low) {
    const ids = await db.$queryRaw<{ id: number }[]>`SELECT id FROM variants WHERE stock_on_hand - stock_reserved <= ${LOW_STOCK}`;
    and.push({ id: { in: ids.map((v) => v.id) }, product: { status: "published" } });
  }
  const where = { AND: and };
  const [count, variants] = await Promise.all([
    db.variant.count({ where }),
    db.variant.findMany({
      where,
      orderBy: [{ productId: "desc" }, { colourOrder: "asc" }, { sizeOrder: "asc" }, { id: "asc" }],
      skip: (page - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      include: { product: { select: { nameEn: true, nameAr: true, status: true } } },
    }),
  ]);
  return {
    pages: Math.max(1, Math.ceil(count / ADMIN_PAGE_SIZE)),
    rows: variants.map((v) => ({
      id: v.id,
      productId: v.productId,
      name: { ar: v.product.nameAr || v.product.nameEn, en: v.product.nameEn || v.product.nameAr },
      published: v.product.status === "published",
      colour: { ar: v.colourAr, en: v.colourEn },
      size: v.size,
      sku: v.sku,
      onHand: v.stockOnHand,
      reserved: v.stockReserved,
      available: availableUnits(v),
      low: availableUnits(v) <= LOW_STOCK,
    })),
  };
}

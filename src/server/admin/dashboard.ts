import "server-only";
import { LOW_STOCK } from "@/lib/stock";
import { db } from "../db";
import { adminOrderRow, ORDER_ROW } from "./orders";

export const countToConfirm = () => db.order.count({ where: { status: "placed" } });
export const countToShip = () => db.order.count({ where: { status: "confirmed" } });
export const countReturnsToReview = () => db.returnRequest.count({ where: { status: "requested" } });

/** Variants of published products with 5 or fewer left to sell (FR-029). */
export async function countLowStock(): Promise<number> {
  const [{ n }] = await db.$queryRaw<{ n: number }[]>`
    SELECT count(*)::int AS n FROM variants v JOIN products p ON p.id = v.product_id
    WHERE p.status = 'published' AND v.stock_on_hand - v.stock_reserved <= ${LOW_STOCK}`;
  return n;
}

/** Totals of orders placed since then, delivery included, without cancelled and unpaid card orders. */
export async function salesSince(from: Date): Promise<number> {
  const { _sum } = await db.order.aggregate({ _sum: { total: true }, where: { placedAt: { gte: from }, status: { notIn: ["cancelled", "payment_pending"] } } });
  return _sum.total ?? 0;
}

export async function latestOrders() {
  return (await db.order.findMany({ ...ORDER_ROW, orderBy: { id: "desc" }, take: 10 })).map(adminOrderRow);
}

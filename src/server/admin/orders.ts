import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Localized } from "../catalog";
import { normaliseMobile, westernDigits } from "@/lib/checkout";
import { db } from "../db";
import type { OrderStatus } from "../orders";
import { expireStalePayments } from "../payments";
import { ADMIN_PAGE_SIZE } from "./products";

/** One line of an orders table (S-27, S-31). */
export type AdminOrderRow = {
  number: number;
  date: Date;
  customer: string;
  governorate: Localized;
  paymentMethod: "cod" | "card";
  paymentStatus: string;
  total: number;
  status: OrderStatus;
};

export const ORDER_ROW = {
  select: {
    number: true, createdAt: true, placedAt: true, contactName: true, paymentMethod: true, paymentStatus: true, total: true, status: true,
    governorate: { select: { governorateAr: true, governorateEn: true } },
  },
} satisfies Prisma.OrderDefaultArgs;

export const adminOrderRow = (o: Prisma.OrderGetPayload<typeof ORDER_ROW>): AdminOrderRow => ({
  number: o.number,
  date: o.placedAt ?? o.createdAt,
  customer: o.contactName,
  governorate: { ar: o.governorate.governorateAr, en: o.governorate.governorateEn },
  paymentMethod: o.paymentMethod,
  paymentStatus: o.paymentStatus,
  total: o.total,
  status: o.status,
});

/** The status tabs, in the order an order goes through them (S-31). */
export const ORDER_TABS = ["placed", "confirmed", "shipped", "delivered", "cancelled", "payment_pending"] as const;

type OrderFilters = { q: string; status: OrderStatus | null; from: Date | null; /** not included */ before: Date | null; page: number };

/** Orders for the list (S-31), searched by number, name or mobile, with how many each tab has. */
export async function listOrders(f: OrderFilters): Promise<{ rows: AdminOrderRow[]; pages: number; counts: Partial<Record<OrderStatus, number>> }> {
  await expireStalePayments();
  const and: Prisma.OrderWhereInput[] = [];
  if (f.q) {
    const number = /^#?(\d{1,9})$/.exec(westernDigits(f.q))?.[1];
    const mobile = normaliseMobile(f.q);
    and.push({
      OR: [
        { contactName: { contains: f.q, mode: "insensitive" } },
        ...(number ? [{ number: Number(number) }] : []),
        ...(/^\d{4,}$/.test(mobile) ? [{ mobile: { contains: mobile } }] : []),
      ],
    });
  }
  if (f.from || f.before) {
    const range = { ...(f.from && { gte: f.from }), ...(f.before && { lt: f.before }) };
    and.push({ OR: [{ placedAt: range }, { placedAt: null, createdAt: range }] });
  }
  const where = { AND: and, ...(f.status && { status: f.status }) };
  const [count, groups, orders] = await Promise.all([
    db.order.count({ where }),
    db.order.groupBy({ by: ["status"], where: { AND: and }, _count: true }),
    // New orders wait their turn: the oldest first. Everything else: the latest first.
    db.order.findMany({ ...ORDER_ROW, where, orderBy: { id: f.status === "placed" ? "asc" : "desc" }, skip: (f.page - 1) * ADMIN_PAGE_SIZE, take: ADMIN_PAGE_SIZE }),
  ]);
  return { rows: orders.map(adminOrderRow), pages: Math.max(1, Math.ceil(count / ADMIN_PAGE_SIZE)), counts: Object.fromEntries(groups.map((g) => [g.status, g._count])) };
}

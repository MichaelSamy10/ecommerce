import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Localized } from "../catalog";
import type { OrderStatus } from "../orders";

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

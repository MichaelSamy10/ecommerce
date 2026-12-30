import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { normaliseMobile, westernDigits } from "@/lib/checkout";
import type { ReturnReason } from "@/lib/returns";
import type { Localized } from "../catalog";
import { db } from "../db";
import type { ReturnStatus } from "../orders";
import { itemPhotos } from "../orders";
import { isRefundOfReturn, isUnclear } from "../refunds";
import { unseal } from "../secret-box";
import { ADMIN_PAGE_SIZE } from "./products";

/** The status tabs, in the order a return goes through them (S-33). */
export const RETURN_TABS = ["requested", "approved", "received", "refunded", "rejected"] as const;

/** What the returned items cost: the refund. The delivery fee is not refunded. */
const amountOf = (items: { quantity: number; orderItem: { unitPrice: number } }[]) => items.reduce((n, i) => n + i.quantity * i.orderItem.unitPrice, 0);

/** One line of the returns table (S-33). */
export type AdminReturnRow = {
  id: number;
  date: Date;
  orderNumber: number;
  customer: string;
  units: number;
  amount: number;
  reason: ReturnReason;
  refundMethod: "card" | "bank" | "wallet";
  status: ReturnStatus;
};

type ReturnFilters = { q: string; status: ReturnStatus | null; page: number };

/** Returns for the list, searched by order number, name or mobile, with how many each tab has. */
export async function listReturns(f: ReturnFilters): Promise<{ rows: AdminReturnRow[]; pages: number; counts: Partial<Record<ReturnStatus, number>> }> {
  const and: Prisma.ReturnRequestWhereInput[] = [];
  if (f.q) {
    const number = /^#?(\d{1,9})$/.exec(westernDigits(f.q))?.[1];
    const mobile = normaliseMobile(f.q);
    and.push({
      order: {
        OR: [
          { contactName: { contains: f.q, mode: "insensitive" } },
          ...(number ? [{ number: Number(number) }] : []),
          ...(/^\d{4,}$/.test(mobile) ? [{ mobile: { contains: mobile } }] : []),
        ],
      },
    });
  }
  const where = { AND: and, ...(f.status && { status: f.status }) };
  const [count, groups, rows] = await Promise.all([
    db.returnRequest.count({ where }),
    db.returnRequest.groupBy({ by: ["status"], where: { AND: and }, _count: true }),
    // Requests wait their turn: the oldest first. Everything else: the latest first.
    db.returnRequest.findMany({
      where,
      orderBy: { id: f.status === "requested" ? "asc" : "desc" },
      skip: (f.page - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      include: { order: { select: { number: true, contactName: true } }, items: { include: { orderItem: { select: { unitPrice: true } } } } },
    }),
  ]);
  return {
    rows: rows.map((r) => ({
      id: r.id,
      date: r.createdAt,
      orderNumber: r.order.number,
      customer: r.order.contactName,
      units: r.items.reduce((n, i) => n + i.quantity, 0),
      amount: r.refundAmount ?? amountOf(r.items),
      reason: r.reason,
      refundMethod: r.refundMethod,
      status: r.status,
    })),
    pages: Math.max(1, Math.ceil(count / ADMIN_PAGE_SIZE)),
    counts: Object.fromEntries(groups.map((g) => [g.status, g._count])),
  };
}

export type AdminReturnItem = {
  /** the return item */
  id: number;
  name: Localized;
  colour: Localized;
  size: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  image: string | null;
  /** its size can still be sold: false once the product or that size was deleted */
  canRestock: boolean;
  restocked: boolean;
};

export type AdminReturn = {
  id: number;
  status: ReturnStatus;
  createdAt: Date;
  reason: ReturnReason;
  comment: string;
  adminNote: string;
  refundMethod: "card" | "bank" | "wallet";
  /** IBAN or wallet number, for cash orders; null once deleted (90 days after the refund) */
  refundAccount: string | null;
  refundReference: string | null;
  refundedAt: Date | null;
  amount: number;
  items: AdminReturnItem[];
  photos: string[];
  order: { number: number; contactName: string; mobile: string; email: string; paymentMethod: "cod" | "card" };
  /**
   * A card refund of this return that went wrong: "failed" was refused (no money sent), "unclear"
   * had no clear answer from Paymob and is settled on the order's page.
   */
  cardRefund: "failed" | "unclear" | null;
  /** another refund of the order had no clear answer: settle it first, so nobody is refunded twice */
  orderUnclear: boolean;
};

/** One return with everything the store needs to handle it (S-33), or null. */
export async function getAdminReturn(id: number): Promise<AdminReturn | null> {
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const r = await db.returnRequest.findUnique({
    where: { id },
    include: {
      items: { orderBy: { id: "asc" }, include: { orderItem: { include: { variant: { select: { id: true } } } } } },
      photos: { select: { id: true }, orderBy: { createdAt: "asc" } },
      order: { select: { number: true, contactName: true, mobile: true, email: true, paymentMethod: true, payments: { where: { type: "refund" }, orderBy: { id: "desc" } } } },
    },
  });
  if (!r) return null;
  const images = await itemPhotos(r.items.map((i) => i.orderItem));
  const own = r.order.payments.filter((p) => isRefundOfReturn(p.reference, r.id));
  const ownUnclear = own.some(isUnclear);
  let account: string | null = null;
  try {
    account = r.refundAccount ? unseal(r.refundAccount) : null;
  } catch {
    account = null;
  }
  return {
    id: r.id,
    status: r.status,
    createdAt: r.createdAt,
    reason: r.reason,
    comment: r.comment,
    adminNote: r.adminNote,
    refundMethod: r.refundMethod,
    refundAccount: account,
    refundReference: r.refundReference,
    refundedAt: r.refundedAt,
    amount: r.refundAmount ?? amountOf(r.items),
    items: r.items.map((i, n) => ({
      id: i.id,
      name: { ar: i.orderItem.productNameAr, en: i.orderItem.productNameEn },
      colour: { ar: i.orderItem.colourAr, en: i.orderItem.colourEn },
      size: i.orderItem.size,
      sku: i.orderItem.sku,
      quantity: i.quantity,
      unitPrice: i.orderItem.unitPrice,
      image: images[n] ?? null,
      canRestock: i.orderItem.variant !== null,
      restocked: i.restocked,
    })),
    photos: r.photos.map((p) => p.id),
    order: { number: r.order.number, contactName: r.order.contactName, mobile: r.order.mobile, email: r.order.email, paymentMethod: r.order.paymentMethod },
    cardRefund: r.status !== "received" ? null : ownUnclear ? "unclear" : own[0]?.status === "failed" ? "failed" : null,
    orderUnclear: !ownUnclear && r.order.payments.some(isUnclear),
  };
}

/** The returns of one order, for its page in the panel (S-32). */
export async function returnsOfOrder(orderNumber: number): Promise<{ id: number; status: ReturnStatus; createdAt: Date; units: number }[]> {
  const rows = await db.returnRequest.findMany({
    where: { order: { number: orderNumber } },
    orderBy: { id: "desc" },
    select: { id: true, status: true, createdAt: true, items: { select: { quantity: true } } },
  });
  return rows.map((r) => ({ id: r.id, status: r.status, createdAt: r.createdAt, units: r.items.reduce((n, i) => n + i.quantity, 0) }));
}

export { amountOf as returnAmount };

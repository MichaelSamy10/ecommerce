import "server-only";
import { createTranslator } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { returnWindow, type ReturnReason, type ReturnWindow } from "@/lib/returns";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import type { Prisma } from "@/generated/prisma/client";
import type { Localized } from "./catalog";
import { db } from "./db";
import { expireStalePayments } from "./payments";
import { getPublicStoreInfo } from "./settings";

/** The delivery address as copied onto the order, so later edits never change it (PRD data model). */
export type AddressSnapshot = {
  name: string;
  mobile: string;
  governorate: Localized;
  city: string;
  street: string;
  building: string;
  floor: string;
  apartment: string;
  notes: string;
};

/** "Giza, Dokki" / "12 Tahrir St, Building 4, Floor 3, Apartment 7" / notes. Name and mobile come separately. */
export function orderAddressLines(a: AddressSnapshot, locale: Locale): string[] {
  const t = createTranslator({ locale, messages: locale === "ar" ? ar : en, namespace: "address" });
  const sep = t("separator");
  const place = [
    a.street,
    t("building", { value: a.building }),
    a.floor && t("floor", { value: a.floor }),
    a.apartment && t("apartment", { value: a.apartment }),
  ].filter(Boolean);
  return [[a.governorate[locale], a.city].join(sep), place.join(sep), a.notes].filter(Boolean);
}

export type OrderStatus = "payment_pending" | "placed" | "confirmed" | "shipped" | "delivered" | "cancelled";

export type ReturnStatus = "requested" | "approved" | "rejected" | "received" | "refunded";

export type OrderReturn = {
  id: number;
  status: ReturnStatus;
  createdAt: Date;
  reason: ReturnReason;
  note: string;
  /** what was refunded, or the price of its items until then */
  refundAmount: number;
  items: { name: Localized; colour: Localized; size: string; quantity: number }[];
};

export type OrderSummary = {
  number: number;
  status: OrderStatus;
  createdAt: Date;
  /** when each status was reached */
  reachedAt: Partial<Record<OrderStatus, Date>>;
  trackingNumber: string | null;
  contactName: string;
  mobile: string;
  email: string;
  address: AddressSnapshot;
  subtotal: number;
  shippingFee: number;
  total: number;
  paymentMethod: "cod" | "card";
  paymentStatus: string;
  /** a code: from lib/cancel, or payment_failed, payment_expired, replaced */
  cancelReason: string | null;
  /** card orders waiting for the gateway: when the 15 minutes run out (FR-017) */
  paymentExpiresAt: Date | null;
  /** a card payment still unconfirmed 2 minutes after the order was made */
  slowConfirming: boolean;
  items: { id: number; name: Localized; colour: Localized; size: string; sku: string; quantity: number; unitPrice: number; image: string | null; finalSale: boolean; returned: number }[];
  /** null before delivery */
  returnWindow: ReturnWindow | null;
  returns: OrderReturn[];
};

/** Each item's photo in its colour, as in the cart. */
export async function itemPhotos(items: { productId: number | null; colourEn: string }[]): Promise<(string | null)[]> {
  const ids = items.flatMap((i) => (i.productId ? [i.productId] : []));
  const images = ids.length ? await db.productImage.findMany({ where: { productId: { in: ids } }, orderBy: { sortOrder: "asc" } }) : [];
  return items.map((i) => {
    const own = images.filter((img) => img.productId === i.productId);
    return (own.find((img) => img.colourEn === i.colourEn) ?? own[0])?.url ?? null;
  });
}

export type OrderCard = { number: number; token: string; status: OrderStatus; createdAt: Date; total: number; count: number; photos: string[] };

/** A customer's orders, newest first (S-19, FR-022). */
export async function getOrdersOf(userId: string): Promise<OrderCard[]> {
  await expireStalePayments();
  const orders = await db.order.findMany({
    where: { userId, accessToken: { not: null } },
    include: { items: { orderBy: { id: "asc" } } },
    orderBy: { id: "desc" },
    take: 100,
  });
  const photos = await itemPhotos(orders.flatMap((o) => o.items));
  let at = 0;
  return orders.map((o) => ({
    number: o.number,
    token: o.accessToken!,
    status: o.status,
    createdAt: o.createdAt,
    total: o.total,
    count: o.items.reduce((n, i) => n + i.quantity, 0),
    photos: photos.slice(at, (at += o.items.length)).filter((p) => p !== null),
  }));
}

/** The order behind a confirmation link. Null for an unknown token. */
export async function getOrderByToken(accessToken: string): Promise<OrderSummary | null> {
  return /^[A-Za-z0-9_-]{32}$/.test(accessToken) ? loadOrder({ accessToken }) : null;
}

/**
 * One order with everything its pages show; the caller checks who may see it. A card order whose 15
 * minutes have run out is cancelled first, so the page never says "Confirming" for an expired one.
 */
export async function loadOrder(where: Prisma.OrderWhereUniqueInput): Promise<OrderSummary | null> {
  const find = () => db.order.findUnique({ where, include: { items: { orderBy: { id: "asc" } }, events: { orderBy: { id: "asc" } }, returns: { orderBy: { id: "desc" }, include: { items: true } } } });
  let o = await find();
  if (!o) return null;
  if (o.status === "payment_pending" && o.paymentExpiresAt && o.paymentExpiresAt < new Date()) {
    await expireStalePayments();
    o = (await find()) ?? o;
  }
  const [photos, { returnWindowDays }] = await Promise.all([itemPhotos(o.items), getPublicStoreInfo()]);
  const items = o.items.map((i, k) => ({
    id: i.id,
    image: photos[k],
    name: { ar: i.productNameAr, en: i.productNameEn },
    colour: { ar: i.colourAr, en: i.colourEn },
    size: i.size,
    sku: i.sku,
    quantity: i.quantity,
    unitPrice: i.unitPrice,
    finalSale: i.isFinalSale,
    returned: o.returns.flatMap((r) => r.items).reduce((n, r) => n + (r.orderItemId === i.id ? r.quantity : 0), 0),
  }));
  const returns = o.returns.map((r) => {
    const lines = r.items.flatMap((ri) => {
      const item = items.find((i) => i.id === ri.orderItemId);
      return item ? [{ ...item, quantity: ri.quantity }] : [];
    });
    return { id: r.id, status: r.status, createdAt: r.createdAt, reason: r.reason, note: r.adminNote, refundAmount: r.refundAmount ?? lines.reduce((n, l) => n + l.unitPrice * l.quantity, 0), items: lines };
  });
  return {
    returns,
    returnWindow: returnWindow({ status: o.status, deliveredAt: o.deliveredAt, items }, returnWindowDays, new Date()),
    createdAt: o.createdAt,
    reachedAt: Object.fromEntries(o.events.filter((e) => e.fromStatus !== e.toStatus).map((e) => [e.toStatus, e.createdAt])),
    trackingNumber: o.courierTrackingNo,
    paymentStatus: o.paymentStatus,
    cancelReason: o.cancelReason,
    paymentExpiresAt: o.paymentExpiresAt,
    slowConfirming: o.status === "payment_pending" && Date.now() - o.createdAt.getTime() > 2 * 60_000,
    number: o.number,
    status: o.status,
    contactName: o.contactName,
    mobile: o.mobile,
    email: o.email,
    address: o.addressSnapshot as AddressSnapshot,
    subtotal: o.subtotal,
    shippingFee: o.shippingFee,
    total: o.total,
    paymentMethod: o.paymentMethod,
    items,
  };
}

import "server-only";
import { createTranslator } from "next-intl";
import type { Locale } from "@/i18n/routing";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import type { Localized } from "./catalog";
import { db } from "./db";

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

export type OrderSummary = {
  number: number;
  status: string;
  contactName: string;
  mobile: string;
  email: string;
  address: AddressSnapshot;
  subtotal: number;
  shippingFee: number;
  total: number;
  paymentMethod: "cod" | "card";
  items: { name: Localized; colour: Localized; size: string; quantity: number; unitPrice: number }[];
};

/** The order behind a confirmation link. Null for an unknown token. */
export async function getOrderByToken(accessToken: string): Promise<OrderSummary | null> {
  if (!/^[A-Za-z0-9_-]{32}$/.test(accessToken)) return null;
  const o = await db.order.findUnique({ where: { accessToken }, include: { items: { orderBy: { id: "asc" } } } });
  if (!o) return null;
  return {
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
    items: o.items.map((i) => ({
      name: { ar: i.productNameAr, en: i.productNameEn },
      colour: { ar: i.colourAr, en: i.colourEn },
      size: i.size,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
    })),
  };
}

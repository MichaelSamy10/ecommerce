import "server-only";
import type { Locale } from "@/i18n/routing";
import type { AddressDetails } from "@/lib/checkout";
import { db } from "./db";
import { orderAddressLines } from "./orders";

export type SavedAddress = { id: number; isDefault: boolean; details: AddressDetails; lines: string[] };

/** A customer's saved addresses, the default first (J-11, FR-020). */
export async function getAddresses(userId: string, locale: Locale): Promise<SavedAddress[]> {
  const rows = await db.address.findMany({ where: { userId }, include: { governorate: true }, orderBy: [{ isDefault: "desc" }, { id: "asc" }] });
  return rows.map((a) => {
    const { city, street, building, floor, apartment, notes, mobile } = a;
    const details = { name: a.recipientName, mobile, governorate: a.governorate.code, city, street, building, floor, apartment, notes };
    const name = { ar: a.governorate.governorateAr, en: a.governorate.governorateEn };
    return { id: a.id, isDefault: a.isDefault, details, lines: orderAddressLines({ ...details, governorate: name }, locale) };
  });
}

"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { checkPayments, checkShipping, checkStoreInfo, STORE_INFO_FIELDS, type PaymentsInput, type ShippingRowInput, type StoreInfoInput } from "@/lib/settings-form";
import { db } from "../db";
import { asAdmin, type AdminResult } from "./auth";

// Saves the Settings page (J-22, FR-032). New checkouts use the new values at once; past orders
// keep the fee and total they were placed with (they hold their own copy).

const rowsSchema = z.array(z.object({ code: z.string().max(40), fee: z.string().max(20), active: z.boolean() })).max(40);

/** The fee and delivery on or off of every governorate. */
export async function saveShipping(rows: ShippingRowInput[]): Promise<AdminResult> {
  return asAdmin(async () => {
    const checked = checkShipping(rowsSchema.parse(rows));
    if (!checked.ok) return { ok: false, error: "invalid", errors: checked.errors as Record<string, string> };
    const known = new Set((await db.shippingZone.findMany({ select: { code: true } })).map((z) => z.code));
    await db.$transaction(checked.value.filter((r) => known.has(r.code)).map((r) => db.shippingZone.update({ where: { code: r.code }, data: { fee: r.fee, isActive: r.active } })));
    updateTag("shipping-zones");
    refresh();
    return { ok: true };
  });
}

/** Cash on delivery and card on or off, and the cash on delivery limit. */
export async function savePayments(input: PaymentsInput): Promise<AdminResult> {
  return asAdmin(async () => {
    const checked = checkPayments(z.object({ codEnabled: z.boolean(), codLimit: z.string().max(20), cardEnabled: z.boolean() }).parse(input));
    if (!checked.ok) return { ok: false, error: "invalid", errors: checked.errors as Record<string, string> };
    await db.storeSettings.upsert({ where: { id: 1 }, create: { id: 1, ...checked.value }, update: checked.value });
    updateTag("settings");
    refresh();
    return { ok: true };
  });
}

/** Contact details, social links and the return window. */
export async function saveStoreInfo(input: StoreInfoInput): Promise<AdminResult> {
  return asAdmin(async () => {
    const shape = Object.fromEntries(STORE_INFO_FIELDS.map((k) => [k, z.string().max(300)])) as Record<keyof StoreInfoInput, z.ZodString>;
    const checked = checkStoreInfo(z.object(shape).parse(input));
    if (!checked.ok) return { ok: false, error: "invalid", errors: checked.errors as Record<string, string> };
    const { social, ...rest } = checked.value;
    const data = { ...rest, socialLinks: social };
    await db.storeSettings.upsert({ where: { id: 1 }, create: { id: 1, ...data }, update: data });
    updateTag("settings");
    refresh();
    return { ok: true };
  });
}

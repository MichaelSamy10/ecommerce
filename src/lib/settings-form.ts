import { z } from "zod";
import { westernDigits } from "./checkout";
import { parseEgp, type Piastres } from "./money";

// The rules of the Settings page (J-22, S-35, FR-032), shared by the forms and the server.
// Error values are keys of the messages' admin.settings.errors.

type Result<T, K extends string> = { ok: true; value: T } | { ok: false; errors: Partial<Record<K, string>> };

/** The highest delivery fee and cash on delivery limit that can be typed, in piastres (100,000 EGP). */
const MAX_AMOUNT = 10_000_000;

// ---------------------------------------------------------------- shipping

export type ShippingRowInput = { code: string; fee: string; active: boolean };
export type ShippingRow = { code: string; fee: Piastres; active: boolean };

/** Every governorate's fee and whether it gets deliveries. Errors are by governorate code. */
export function checkShipping(rows: ShippingRowInput[]): Result<ShippingRow[], string> {
  const errors: Record<string, string> = {};
  const value: ShippingRow[] = [];
  for (const r of rows) {
    const fee = parseEgp(r.fee.trim());
    if (fee === null || fee > MAX_AMOUNT) errors[r.code] = r.fee.trim().startsWith("-") ? "negative" : "fee";
    else value.push({ code: r.code, fee, active: r.active });
  }
  if (rows.length > 0 && rows.every((r) => !r.active)) errors._all = "noDelivery";
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}

// ---------------------------------------------------------------- payments

export type PaymentsInput = { codEnabled: boolean; codLimit: string; cardEnabled: boolean };
export type Payments = { codEnabled: boolean; codLimit: Piastres; cardEnabled: boolean };

/** Cash on delivery and card on or off, and the most a cash order may cost. One must stay on. */
export function checkPayments(input: PaymentsInput): Result<Payments, "codLimit" | "methods"> {
  const errors: Partial<Record<"codLimit" | "methods", string>> = {};
  const codLimit = parseEgp(input.codLimit.trim());
  if (codLimit === null || codLimit === 0 || codLimit > MAX_AMOUNT) errors.codLimit = input.codLimit.trim().startsWith("-") ? "negative" : "codLimit";
  if (!input.codEnabled && !input.cardEnabled) errors.methods = "methods";
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value: { codEnabled: input.codEnabled, codLimit: codLimit!, cardEnabled: input.cardEnabled } };
}

// ---------------------------------------------------------------- store info

export const STORE_INFO_FIELDS = ["phone", "email", "addressEn", "addressAr", "instagram", "facebook", "tiktok", "returnWindowDays"] as const;
export type StoreInfoField = (typeof STORE_INFO_FIELDS)[number];
export type StoreInfoInput = Record<StoreInfoField, string>;
export type StoreInfo = {
  phone: string | null;
  email: string | null;
  addressEn: string | null;
  addressAr: string | null;
  social: { instagram?: string; facebook?: string; tiktok?: string };
  returnWindowDays: number;
};

/** Empty is fine (the field is then not shown); otherwise a web address starting with https:// */
const link = (host: RegExp) => (v: string) => v === "" || (/^https:\/\/[^\s]+$/.test(v) && host.test(new URL(v).hostname));
const SOCIAL = { instagram: link(/(^|\.)instagram\.com$/), facebook: link(/(^|\.)(facebook\.com|fb\.com)$/), tiktok: link(/(^|\.)tiktok\.com$/) };

/** The store's contact details shown in the footer and emails, its social links and the return window. */
export function checkStoreInfo(input: StoreInfoInput): Result<StoreInfo, StoreInfoField> {
  const v = Object.fromEntries(STORE_INFO_FIELDS.map((k) => [k, (input[k] ?? "").trim()])) as StoreInfoInput;
  const errors: Partial<Record<StoreInfoField, string>> = {};
  const phone = westernDigits(v.phone).replace(/[\s-]/g, "");
  if (phone && !/^\+?\d{7,15}$/.test(phone)) errors.phone = "phone";
  if (v.email && !z.email().safeParse(v.email).success) errors.email = "email";
  if (v.addressEn.length > 200) errors.addressEn = "long";
  if (v.addressAr.length > 200) errors.addressAr = "long";
  for (const k of ["instagram", "facebook", "tiktok"] as const) {
    let ok = false;
    try {
      ok = v[k].length <= 200 && SOCIAL[k](v[k]);
    } catch {
      ok = false;
    }
    if (!ok) errors[k] = "link";
  }
  const days = westernDigits(v.returnWindowDays);
  if (!/^\d{1,2}$/.test(days) || Number(days) < 1 || Number(days) > 60) errors.returnWindowDays = "days";
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      phone: phone || null,
      email: v.email ? v.email.toLowerCase() : null,
      addressEn: v.addressEn || null,
      addressAr: v.addressAr || null,
      social: Object.fromEntries((["instagram", "facebook", "tiktok"] as const).filter((k) => v[k]).map((k) => [k, v[k]])),
      returnWindowDays: Number(days),
    },
  };
}

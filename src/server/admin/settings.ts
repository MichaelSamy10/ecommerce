import "server-only";
import type { Localized } from "../catalog";
import { db } from "../db";
import { cardConfigured } from "../paymob";

export type AdminSettings = {
  zones: { code: string; name: Localized; fee: number; active: boolean }[];
  payments: { codEnabled: boolean; codLimit: number; cardEnabled: boolean; /** the Paymob keys are set on the server */ cardReady: boolean };
  store: { phone: string; email: string; addressEn: string; addressAr: string; instagram: string; facebook: string; tiktok: string; returnWindowDays: number };
};

/** Everything the Settings page edits (S-35), read fresh, never from a cache. */
export async function getAdminSettings(): Promise<AdminSettings> {
  const [zones, s] = await Promise.all([db.shippingZone.findMany({ orderBy: { sortOrder: "asc" } }), db.storeSettings.findUnique({ where: { id: 1 } })]);
  const links = (s?.socialLinks ?? {}) as Record<string, unknown>;
  const link = (k: string) => (typeof links[k] === "string" ? (links[k] as string) : "");
  return {
    zones: zones.map((z) => ({ code: z.code, name: { ar: z.governorateAr, en: z.governorateEn }, fee: z.fee, active: z.isActive })),
    payments: { codEnabled: s?.codEnabled ?? true, codLimit: s?.codLimit ?? 1_000_000, cardEnabled: s?.cardEnabled ?? true, cardReady: cardConfigured() },
    store: {
      phone: s?.phone ?? "",
      email: s?.email ?? "",
      addressEn: s?.addressEn ?? "",
      addressAr: s?.addressAr ?? "",
      instagram: link("instagram"),
      facebook: link("facebook"),
      tiktok: link("tiktok"),
      returnWindowDays: s?.returnWindowDays ?? 14,
    },
  };
}

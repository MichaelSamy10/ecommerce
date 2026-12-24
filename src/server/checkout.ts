import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { deliverySchema, type DeliveryDetails } from "@/lib/checkout";
import type { Localized } from "./catalog";
import { db } from "./db";

export type Zone = { id: number; code: string; name: Localized; fee: number; active: boolean };

/** All 27 governorates with their fee; ones with delivery off are listed so the form can say so (FR-013). */
export async function getShippingZones(): Promise<Zone[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("shipping-zones");
  const rows = await db.shippingZone.findMany({ orderBy: { sortOrder: "asc" } });
  return rows.map((z) => ({
    id: z.id,
    code: z.code,
    name: { ar: z.governorateAr, en: z.governorateEn },
    fee: z.fee,
    active: z.isActive,
  }));
}

export type PaymentSettings = { codEnabled: boolean; codLimit: number; cardEnabled: boolean };

export async function getPaymentSettings(): Promise<PaymentSettings> {
  "use cache";
  cacheLife("hours");
  cacheTag("settings");
  const s = await db.storeSettings.findUnique({ where: { id: 1 } });
  return { codEnabled: s?.codEnabled ?? true, codLimit: s?.codLimit ?? 1_000_000, cardEnabled: s?.cardEnabled ?? true };
}

/** COD is offered when it is on and the total is at or below the limit (FR-014). */
export function codAllowed(settings: PaymentSettings, total: number): boolean {
  return settings.codEnabled && total <= settings.codLimit;
}

/** The delivery details saved on this cart, if they are still complete and valid. */
export async function readDelivery(token: string | null): Promise<DeliveryDetails | null> {
  if (!token) return null;
  const cart = await db.cart.findUnique({ where: { guestToken: token }, select: { delivery: true } });
  const parsed = deliverySchema.safeParse(cart?.delivery ?? null);
  return parsed.success ? parsed.data : null;
}

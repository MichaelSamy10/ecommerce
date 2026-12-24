import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "./db";

export type PublicStoreInfo = {
  phone: string | null;
  email: string | null;
  social: { instagram?: string; facebook?: string; tiktok?: string };
  /** days after delivery an unworn item can be returned */
  returnWindowDays: number;
};

/** Contact fields and the return window, safe to show to anyone (StoreSettings: "Public: read contact fields"). */
export async function getPublicStoreInfo(): Promise<PublicStoreInfo> {
  "use cache";
  cacheLife("hours");
  cacheTag("settings");

  const s = await db.storeSettings.findUnique({ where: { id: 1 } });
  const links = (s?.socialLinks ?? {}) as Record<string, unknown>;
  const pick = (k: string) => (typeof links[k] === "string" && links[k] ? (links[k] as string) : undefined);
  return {
    phone: s?.phone ?? null,
    email: s?.email ?? null,
    social: { instagram: pick("instagram"), facebook: pick("facebook"), tiktok: pick("tiktok") },
    returnWindowDays: s?.returnWindowDays ?? 14,
  };
}

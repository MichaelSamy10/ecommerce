"use server";

import { checkTrack, type TrackField } from "@/lib/track";
import { routes } from "@/lib/routes";
import { clearTries, takeTry } from "./attempts";
import { db } from "./db";

export type TrackResult =
  | { status: "found"; href: string }
  | { status: "invalid"; errors: Partial<Record<TrackField, string>> }
  | { status: "notFound" }
  | { status: "paused"; minutes: number };

/**
 * Finds a guest's order by its number and mobile (S-12, FR-022). The answer is the same whether the
 * number or the mobile is wrong. After 5 failures in 15 minutes for one number, or one mobile, it
 * pauses: neither can be guessed by trying the other over and over.
 */
export async function trackOrder(input: Record<string, unknown>): Promise<TrackResult> {
  const checked = checkTrack(input);
  if (!checked.ok) return { status: "invalid", errors: checked.errors };
  const { number, mobile } = checked.value;
  const minutes = (await takeTry("track-number", number)) ?? (await takeTry("track-mobile", mobile));
  if (minutes !== null) return { status: "paused", minutes };
  const order = await db.order.findFirst({ where: { number: Number(number), mobile }, select: { accessToken: true } });
  if (!order?.accessToken) return { status: "notFound" };
  await clearTries("track-number", number);
  await clearTries("track-mobile", mobile);
  return { status: "found", href: routes.order(order.accessToken) };
}

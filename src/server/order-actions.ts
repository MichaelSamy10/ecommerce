"use server";

import { refresh, updateTag } from "next/cache";
import { after } from "next/server";
import { isCustomerCancelReason } from "@/lib/cancel";
import { cancelOrder, sendCancelled } from "./cancel-order";
import { db } from "./db";

/**
 * The shopper cancels their order (S-20, FR-023), from the order page. The order's secret is the
 * permission, so it works for guests too. "late": it shipped, or was cancelled, a moment earlier.
 */
export async function cancelMyOrder(token: string, reason: string): Promise<"cancelled" | "late"> {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{32}$/.test(token) || !isCustomerCancelReason(reason)) throw new Error("Bad cancel request");
  const order = await db.order.findUnique({ where: { accessToken: token }, select: { id: true } });
  if (!order) throw new Error("No such order");
  const done = await cancelOrder({ orderId: order.id, reason, actor: "customer", from: ["placed", "confirmed"] });
  if (done) {
    updateTag("products");
    after(() => sendCancelled(order.id));
  }
  refresh();
  return done ? "cancelled" : "late";
}

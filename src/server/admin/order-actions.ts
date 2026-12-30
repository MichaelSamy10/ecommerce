"use server";

import { refresh, updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { STORE_CANCEL_REASONS } from "@/lib/cancel";
import { returnWindow } from "@/lib/returns";
import { cancelOrder, sendCancelled } from "../cancel-order";
import { db } from "../db";
import { sendOrderUpdate } from "../order-update-email";
import { lockOrder } from "../payments";
import { cardMoney, refundCard, settleUnclearRefund } from "../refunds";
import { asAdmin, type AdminResult } from "./auth";
import { finishReturnRefund } from "./return-steps";

// What the store does with one order (J-20, FR-030). Each answers "moved" if the order is no longer
// as the page shows it, and the page then shows how it is now.

const number = z.number().int().positive();
const FROM = { confirmed: "placed", shipped: "confirmed", delivered: "shipped" } as const;
const moveSchema = z.object({ number, to: z.enum(["confirmed", "shipped", "delivered"]), tracking: z.string().trim().max(60).optional() });

async function idOf(orderNumber: number): Promise<number> {
  return (await db.order.findUniqueOrThrow({ where: { number: orderNumber }, select: { id: true } })).id;
}

const moved = (): AdminResult => {
  refresh();
  return { ok: false, error: "moved" };
};

/** Moves an order one step forward: Confirmed, Shipped with a tracking number, Delivered. */
export async function moveOrder(input: { number: number; to: "confirmed" | "shipped" | "delivered"; tracking?: string }): Promise<AdminResult> {
  return asAdmin(async (admin) => {
    const { number, to, tracking } = moveSchema.parse(input);
    if (to === "shipped" && !tracking) return { ok: false, error: "tracking" };
    const id = await idOf(number);
    const now = new Date();
    const done = await db.$transaction(async (tx) => {
      const order = await lockOrder(tx, id);
      if (order.status !== FROM[to]) return false;
      if (to === "shipped") {
        // Its units leave the shelf. Never below 0, if the stock was counted lower meanwhile.
        for (const { variantId, quantity } of order.items) {
          if (variantId) await tx.$executeRaw`UPDATE variants SET stock_on_hand = GREATEST(0, stock_on_hand - ${quantity}), stock_reserved = GREATEST(0, stock_reserved - ${quantity}) WHERE id = ${variantId}`;
        }
      }
      await tx.order.update({
        where: { id },
        data: {
          status: to,
          ...(to === "shipped" && { courierTrackingNo: tracking }),
          ...(to === "delivered" && { deliveredAt: now }),
          events: { create: { fromStatus: order.status, toStatus: to, actor: admin.id, note: to === "shipped" ? tracking : null } },
        },
      });
      return true;
    });
    if (!done) return moved();
    if (to === "shipped") updateTag("products");
    after(() => sendMoved(id, to, tracking));
    refresh();
    return { ok: true };
  });
}

async function sendMoved(orderId: number, to: keyof typeof FROM, tracking = "") {
  if (to === "confirmed") return sendOrderUpdate(orderId, { kind: "confirmed" });
  if (to === "shipped") return sendOrderUpdate(orderId, { kind: "shipped", tracking });
  const [order, settings] = await Promise.all([
    db.order.findUnique({ where: { id: orderId }, include: { items: true } }),
    db.storeSettings.findUnique({ where: { id: 1 }, select: { returnWindowDays: true } }),
  ]);
  const items = order?.items.map((i) => ({ quantity: i.quantity, finalSale: i.isFinalSale, returned: 0 })) ?? [];
  const window = order && returnWindow({ status: order.status, deliveredAt: order.deliveredAt, items }, settings?.returnWindowDays ?? 14, new Date());
  await sendOrderUpdate(orderId, { kind: "delivered", returnUntil: window?.state === "open" ? window.until : null });
}

/** The courier handed over the cash of a delivered order. */
export async function collectCash(orderNumber: number): Promise<AdminResult> {
  return asAdmin(async (admin) => {
    const id = await idOf(number.parse(orderNumber));
    const done = await db.$transaction(async (tx) => {
      const order = await lockOrder(tx, id);
      if (order.status !== "delivered" || order.paymentMethod !== "cod" || order.codCollected) return false;
      await tx.order.update({
        where: { id },
        data: {
          codCollected: true,
          ...(order.paymentStatus === "pending" && { paymentStatus: "paid" }),
          events: { create: { fromStatus: "delivered", toStatus: "delivered", actor: admin.id, note: "cash collected" } },
        },
      });
      return true;
    });
    if (!done) return moved();
    refresh();
    return { ok: true };
  });
}

const cancelSchema = z.object({ number, reason: z.enum(STORE_CANCEL_REASONS), note: z.string().trim().max(500) });

/** Cancels an order before it is delivered. Its units go back on sale and card money is refunded. */
export async function cancelByStore(input: { number: number; reason: string; note: string }): Promise<AdminResult<{ refund: string }>> {
  return asAdmin(async (admin) => {
    const checked = cancelSchema.safeParse(input);
    if (!checked.success) return { ok: false, error: "reason" };
    const id = await idOf(checked.data.number);
    const done = await cancelOrder({ orderId: id, reason: checked.data.reason, note: checked.data.note, actor: admin.id, from: ["placed", "confirmed", "shipped"] });
    refresh();
    if (!done) return { ok: false, error: "moved" };
    updateTag("products");
    after(() => sendCancelled(id));
    return { ok: true, refund: done.refund };
  });
}

/**
 * Sends the card money of a cancelled order again, after a refund that failed or was never made.
 * `byHand`: an admin already refunded it in the Paymob dashboard, so it is only written down.
 */
export async function retryRefund(orderNumber: number, byHand = false): Promise<AdminResult> {
  return asAdmin(async (admin) => {
    const id = await idOf(number.parse(orderNumber));
    const order = await db.order.findUniqueOrThrow({ where: { id }, include: { payments: true } });
    if (order.status !== "cancelled") return moved();
    const amount = cardMoney(order.payments).left;
    const result = await refundCard(id, admin.id, { byHand: z.boolean().parse(byHand) });
    if (result === "none") return moved();
    refresh();
    if (result !== "refunded") return { ok: false, error: result === "failed" ? "refundFailed" : "refundUnclear" };
    after(() => sendOrderUpdate(id, { kind: "refunded", amount, to: "card" }, `refunded-${amount}`));
    return { ok: true };
  });
}

/** What the admin saw in the Paymob dashboard about a refund without a clear answer. */
export async function answerUnclearRefund(refundId: number, refunded: boolean): Promise<AdminResult> {
  return asAdmin(async (admin) => {
    const settled = await settleUnclearRefund(z.number().int().positive().parse(refundId), z.boolean().parse(refunded), admin.id);
    if (!settled) return moved();
    // A refund for a return (J-21) closes the return, which sends its own email.
    if (refunded && settled.returnId) await finishReturnRefund(settled.returnId, settled.amount, admin.id);
    else if (refunded) after(() => sendOrderUpdate(settled.orderId, { kind: "refunded", amount: settled.amount, to: "card" }, `refunded-${settled.amount}`));
    refresh();
    return { ok: true };
  });
}

/** Adds an internal note to the order's history. Shoppers never see it. */
export async function addNote(orderNumber: number, text: string): Promise<AdminResult> {
  return asAdmin(async (admin) => {
    const note = z.string().trim().max(1000).parse(text);
    if (!note) return { ok: false, error: "note" };
    const order = await db.order.findUniqueOrThrow({ where: { number: number.parse(orderNumber) }, select: { id: true, status: true } });
    await db.orderEvent.create({ data: { orderId: order.id, fromStatus: order.status, toStatus: order.status, actor: admin.id, note } });
    refresh();
    return { ok: true };
  });
}

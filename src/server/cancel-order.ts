import "server-only";
import type { OrderStatus } from "./orders";
import { db } from "./db";
import { sendOrderUpdate } from "./order-update-email";
import { lockOrder } from "./payments";
import { cardMoney, refundCard, type RefundResult } from "./refunds";

type Cancel = {
  orderId: number;
  /** a code from lib/cancel */
  reason: string;
  /** "customer" or the admin's id */
  actor: string;
  note?: string;
  /** the statuses it may be cancelled from */
  from: OrderStatus[];
};

/**
 * Cancels an order (J-13 by the shopper, J-20 by the store): its units are for sale again, a card
 * payment is refunded in full. The cancellation is saved first: if the refund fails, the order stays
 * cancelled and marked Paid, for the store to try again. Null if its status doesn't allow it.
 */
export async function cancelOrder({ orderId, reason, actor, note, from }: Cancel): Promise<{ refund: RefundResult } | null> {
  const paid = await db.$transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    if (!from.includes(order.status)) return null;
    // Before shipping its units are only reserved; after, they had left the shelf and come back to it.
    const shipped = order.status === "shipped";
    for (const { variantId, quantity } of order.items) {
      if (!variantId) continue;
      await tx.variant.update({ where: { id: variantId }, data: shipped ? { stockOnHand: { increment: quantity } } : { stockReserved: { decrement: quantity } } });
    }
    await tx.order.update({
      where: { id: orderId },
      data: { status: "cancelled", cancelReason: reason, events: { create: { fromStatus: order.status, toStatus: "cancelled", actor, note: note || null } } },
    });
    return { card: order.paymentMethod === "card" && order.paymentStatus === "paid" };
  });
  if (!paid) return null;
  return { refund: paid.card ? await refundCard(orderId, actor) : "none" };
}

/** The cancellation email. Call it with `after()`, once the refund is settled. */
export async function sendCancelled(orderId: number): Promise<void> {
  const order = await db.order.findUnique({ where: { id: orderId }, select: { paymentStatus: true, payments: true } });
  const charged = order ? cardMoney(order.payments).charged : 0;
  await sendOrderUpdate(orderId, { kind: "cancelled", ...(charged > 0 && { refund: { amount: charged, done: order?.paymentStatus === "refunded" } }) });
}

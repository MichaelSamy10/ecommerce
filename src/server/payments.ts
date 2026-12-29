import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "./db";
import type { Outcome } from "./paymob";

/**
 * Card orders between "Pay now" and the gateway's answer (J-07). The order is made, and its stock
 * reserved, before the shopper leaves for the payment page, as Payment pending (FR-016, FR-017):
 * - paid: it becomes Placed and Paid, and the cart it came from is emptied
 * - declined, cancelled or not confirmed within 15 minutes: it is Cancelled, its stock released,
 *   and the cart is kept so the shopper can try again or pay cash on delivery
 * Every change locks the order row first, so the server callback, the shopper's redirect and the
 * expiry can arrive in any order, or at once, and each result is applied once.
 */

export const PAYMENT_HOLD_MINUTES = 15;

type Tx = Prisma.TransactionClient;

async function lockOrder(tx: Tx, orderId: number) {
  await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
  return tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
}

/** Cancels a card order that is still waiting, and gives its units back. False if it moved on. */
async function cancelPending(tx: Tx, orderId: number, reason: "payment_failed" | "payment_expired" | "replaced", note?: string) {
  const order = await lockOrder(tx, orderId);
  if (order.status !== "payment_pending") return false;
  for (const item of order.items) {
    if (item.variantId) {
      await tx.variant.update({ where: { id: item.variantId }, data: { stockReserved: { decrement: item.quantity } } });
    }
  }
  await tx.order.update({
    where: { id: orderId },
    data: {
      status: "cancelled",
      paymentStatus: "failed",
      cancelReason: reason,
      events: { create: { fromStatus: "payment_pending", toStatus: "cancelled", actor: "system", note: note ?? reason } },
    },
  });
  await tx.payment.updateMany({ where: { orderId, status: "pending" }, data: { status: "failed" } });
  return true;
}

/** Cancels card orders whose 15 minutes have passed (FR-017). Returns how many were cancelled. */
export async function expireStalePayments(now = new Date()): Promise<number> {
  const stale = await db.order.findMany({
    where: { status: "payment_pending", paymentExpiresAt: { lt: now } },
    select: { id: true },
    take: 50,
  });
  let n = 0;
  for (const { id } of stale) {
    if (await db.$transaction((tx) => cancelPending(tx, id, "payment_expired"))) n++;
  }
  return n;
}

/**
 * A shopper who went to the payment page and came back (Back, or a closed tab) and now pays another
 * way: the waiting card order from the same cart is cancelled, so its units are free again.
 */
export async function cancelWaitingForCart(cartToken: string): Promise<number> {
  const waiting = await db.payment.findMany({
    where: { cartToken, status: "pending", order: { status: "payment_pending" } },
    select: { orderId: true },
  });
  let n = 0;
  for (const { orderId } of waiting) {
    if (await db.$transaction((tx) => cancelPending(tx, orderId, "replaced", "replaced by a new checkout"))) n++;
  }
  return n;
}

export type Applied = {
  orderId: number;
  accessToken: string;
  language: "ar" | "en";
  status: "payment_pending" | "placed" | "cancelled" | string;
  /** the money was taken (also when it came after the order was cancelled) */
  paid: boolean;
  /** true only the first time this payment is confirmed, so emails go out once */
  newlyPaid: boolean;
};

/**
 * Applies a verified gateway result to its order. Safe to call more than once with the same result.
 * A payment for a different amount than the order is never treated as paid.
 * Paymob's signature doesn't cover our reference, so a real result could be resent with another
 * order's reference. Paymob's own order id is signed: it must be the one saved for this payment.
 */
export async function applyPaymentResult(r: {
  reference: string;
  /** Paymob's order id, from the signed fields */
  gatewayOrderId: string;
  transactionId: string;
  amount: number;
  outcome: Outcome;
  raw: Prisma.InputJsonValue;
}): Promise<Applied | null> {
  const payment = await db.payment.findUnique({ where: { reference: r.reference } });
  if (!payment) return null;
  if (!payment.gatewayOrderId || payment.gatewayOrderId !== r.gatewayOrderId) {
    console.error(`[payments] result ${r.transactionId} is for another Paymob order than payment ${payment.id}: ignored`);
    return null;
  }

  return db.$transaction(async (tx) => {
    const order = await lockOrder(tx, payment.orderId);
    const attempt = await tx.payment.findUniqueOrThrow({ where: { id: payment.id }, select: { status: true } });
    const base = { orderId: order.id, accessToken: order.accessToken ?? "", language: order.language, paid: order.paymentStatus === "paid" };
    const record = (status: "pending" | "succeeded" | "failed") =>
      tx.payment.update({ where: { id: payment.id }, data: { status, gatewayRef: r.transactionId, rawResponse: r.raw } });

    // Already settled (a repeated callback, or the redirect after the server callback): nothing to do.
    // A payment cancelled by the 15-minute limit can still be paid late, so that is let through.
    const settled = attempt.status === "succeeded" || (attempt.status === "failed" && r.outcome !== "paid");
    if (r.outcome === "pending" || order.paymentStatus === "paid" || settled) {
      return { ...base, status: order.status, newlyPaid: false };
    }

    if (r.outcome === "paid" && r.amount === payment.amount) {
      await record("succeeded");
      if (order.status === "payment_pending") {
        await tx.order.update({
          where: { id: order.id },
          data: {
            status: "placed",
            paymentStatus: "paid",
            placedAt: new Date(),
            paymentExpiresAt: null,
            events: { create: { fromStatus: "payment_pending", toStatus: "placed", actor: "system", note: `card paid · ${r.transactionId}` } },
          },
        });
        if (payment.cartToken) await tx.cart.deleteMany({ where: { guestToken: payment.cartToken } });
        return { ...base, status: "placed", paid: true, newlyPaid: true };
      }
      // Paid after the order was already cancelled (it expired, or the shopper started again): the
      // money is taken but the units may be gone. Kept on the order for the store to refund (J-20).
      await tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: "paid",
          events: { create: { fromStatus: order.status, toStatus: order.status, actor: "system", note: `card paid after cancellation · refund needed · ${r.transactionId}` } },
        },
      });
      console.error(`[payments] order ${order.number} was paid after it was cancelled: refund needed`);
      return { ...base, status: order.status, paid: true, newlyPaid: false };
    }

    if (r.outcome === "paid") {
      console.error(`[payments] order ${order.number}: paid ${r.amount}, expected ${payment.amount}`);
    }
    await record("failed");
    await cancelPending(tx, order.id, "payment_failed", `card payment failed · ${r.transactionId}`);
    const now = await tx.order.findUniqueOrThrow({ where: { id: order.id }, select: { status: true } });
    return { ...base, status: now.status, newlyPaid: false };
  });
}

/** The gateway couldn't start the payment: the order is cancelled at once and its units freed. */
export async function abandonPayment(orderId: number): Promise<void> {
  await db.$transaction((tx) => cancelPending(tx, orderId, "payment_failed", "the payment page could not be opened"));
}

/**
 * A card payment this cart started that is still open, for exactly the cart's items as they are now,
 * with at least a minute left. Going Back from the payment page and tapping Pay now again reopens
 * it, instead of starting a second payment for the same things.
 */
export async function waitingPayment(cartToken: string) {
  const p = await db.payment.findFirst({
    where: {
      cartToken,
      status: "pending",
      checkoutUrl: { not: null },
      order: { status: "payment_pending", paymentExpiresAt: { gt: new Date(Date.now() + 60_000) } },
    },
    orderBy: { id: "desc" },
    include: { order: { include: { items: true } } },
  });
  if (!p?.checkoutUrl) return null;
  const cart = await db.cart.findUnique({ where: { guestToken: cartToken }, include: { items: true } });
  const lines = (xs: { variantId: number | null; quantity: number }[]) =>
    xs.map((i) => `${i.variantId}:${i.quantity}`).sort().join(",");
  if (!cart || lines(cart.items) !== lines(p.order.items)) return null;
  return { checkoutUrl: p.checkoutUrl, order: p.order };
}

import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { availableUnits } from "@/lib/stock";
import { db } from "./db";
import type { Outcome } from "./paymob";

/**
 * Card orders between "Pay now" and the gateway's answer (J-07). The order is made, and its stock
 * reserved, before the shopper leaves for the payment page, as Payment pending (FR-016, FR-017):
 * - paid: it becomes Placed and Paid, and its items leave the cart they came from
 * - declined, cancelled or not confirmed within 15 minutes: it is Cancelled, its stock released,
 *   and the cart is kept so the shopper can try again or pay cash on delivery
 * - declined, then paid on the same payment page: it is Placed after all, if its units are still free
 * - money taken for an order that can't go ahead (paid too late, a wrong amount, units gone): it
 *   stays Cancelled but is marked Paid, with a "refund needed" note, and the shopper is told
 * Every change locks the order row first, so the server callback, the shopper's redirect and the
 * expiry can arrive in any order, or at once, and each result is applied once.
 */

export const PAYMENT_HOLD_MINUTES = 15;

type Tx = Prisma.TransactionClient;

/** Locks the order's row: every change to an order starts with this. */
export async function lockOrder(tx: Tx, orderId: number) {
  await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
  // By variant, so two changes at once take the stock rows in the same order as placing an order does.
  return tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: { orderBy: { variantId: "asc" } } } });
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

type OrderItems = { variantId: number | null; quantity: number }[];

/** Takes a paid order's units out of the cart it came from. Anything added since stays there. */
async function removeFromCart(tx: Tx, cartToken: string | null, items: OrderItems) {
  if (!cartToken) return;
  const cart = await tx.cart.findUnique({ where: { guestToken: cartToken }, include: { items: true } });
  if (!cart) return;
  let left = 0;
  for (const line of cart.items) {
    const quantity = line.quantity - (items.find((i) => i.variantId === line.variantId)?.quantity ?? 0);
    if (quantity > 0) {
      left++;
      if (quantity !== line.quantity) await tx.cartItem.update({ where: { id: line.id }, data: { quantity } });
    } else await tx.cartItem.delete({ where: { id: line.id } });
  }
  if (left === 0) await tx.cart.delete({ where: { id: cart.id } });
}

/**
 * A declined order paid at the second try, on the same payment page: holds its units again. False
 * if they are gone, or if the shopper has already ordered another way from that cart.
 */
async function reserveAgain(tx: Tx, orderId: number, cartToken: string | null, items: OrderItems): Promise<boolean> {
  if (!cartToken || items.length === 0) return false;
  // Cash on delivery deletes the cart; another card order from it has its own payment.
  const cart = await tx.cart.findUnique({ where: { guestToken: cartToken }, select: { id: true } });
  const other = await tx.payment.count({ where: { cartToken, orderId: { not: orderId }, order: { status: { not: "cancelled" } } } });
  if (!cart || other > 0) return false;

  const ids = items.flatMap((i) => (i.variantId ? [i.variantId] : []));
  if (ids.length !== items.length) return false;
  await tx.$queryRaw`SELECT id FROM variants WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`;
  const variants = new Map((await tx.variant.findMany({ where: { id: { in: ids } } })).map((v) => [v.id, v]));
  const free = items.every((i) => {
    const v = variants.get(i.variantId!);
    return v !== undefined && availableUnits(v) >= i.quantity;
  });
  if (!free) return false;
  for (const i of items) {
    await tx.variant.update({ where: { id: i.variantId! }, data: { stockReserved: { increment: i.quantity } } });
  }
  return true;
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
 * A payment for a different amount than the order never places it: it is cancelled, to be refunded.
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

    if (r.outcome === "paid") {
      const rightAmount = r.amount === payment.amount;
      const retried =
        rightAmount &&
        order.status === "cancelled" &&
        order.cancelReason === "payment_failed" &&
        (await reserveAgain(tx, order.id, payment.cartToken, order.items));
      if (rightAmount && (order.status === "payment_pending" || retried)) {
        await record("succeeded");
        await tx.order.update({
          where: { id: order.id },
          data: {
            status: "placed",
            paymentStatus: "paid",
            placedAt: new Date(),
            paymentExpiresAt: null,
            cancelReason: null,
            events: { create: { fromStatus: order.status, toStatus: "placed", actor: "system", note: `card paid${retried ? " at another try" : ""} · ${r.transactionId}` } },
          },
        });
        await removeFromCart(tx, payment.cartToken, order.items);
        return { ...base, status: "placed", paid: true, newlyPaid: true };
      }
      // The money is taken but the order can't go ahead: it was cancelled before (it expired, or the
      // shopper started again), or the amount is wrong. Kept on the order for the store to refund (J-20).
      const why = rightAmount ? "card paid after cancellation" : `card paid ${r.amount} piastres instead of ${payment.amount}`;
      await cancelPending(tx, order.id, "payment_failed", "card paid with a wrong amount");
      await record("succeeded");
      await tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: "paid",
          events: { create: { fromStatus: "cancelled", toStatus: "cancelled", actor: "system", note: `${why} · refund needed · ${r.transactionId}` } },
        },
      });
      console.error(`[payments] order ${order.number}: ${why}: refund needed`);
      return { ...base, status: "cancelled", paid: true, newlyPaid: false };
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

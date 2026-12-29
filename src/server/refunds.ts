import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { formatAmount } from "@/lib/money";
import { db } from "./db";
import { lockOrder } from "./payments";
import { refundTransaction } from "./paymob";

/**
 * - refunded: Paymob accepted it
 * - failed: Paymob refused, no money moved: it can be tried again
 * - unknown: no clear answer. The money may be on its way, so it is not sent again until someone has
 *   looked in the Paymob dashboard
 * - none: nothing (more) to refund on this order
 */
export type RefundResult = "refunded" | "failed" | "unknown" | "none";

type PaymentRow = { type: string; status: string; amount: number; rawResponse: Prisma.JsonValue };

/** What the card was really charged, which can differ from the order's total (see applyPaymentResult). */
const chargedOf = (p: PaymentRow) => {
  const raw = p.rawResponse as { amount_cents?: unknown } | null;
  return typeof raw?.amount_cents === "number" && raw.amount_cents > 0 ? raw.amount_cents : p.amount;
};

/** Card money of an order: taken, given back, and refunds sent without a clear answer yet. */
export function cardMoney(payments: PaymentRow[]) {
  const sum = (type: string, status: string, of: (p: PaymentRow) => number) =>
    payments.filter((p) => p.type === type && p.status === status).reduce((n, p) => n + of(p), 0);
  const charged = sum("charge", "succeeded", chargedOf);
  const refunded = sum("refund", "succeeded", (p) => p.amount);
  const unclear = sum("refund", "pending", (p) => p.amount);
  return { charged, refunded, unclear, left: charged - refunded - unclear };
}

/**
 * Sends card money back through Paymob (FR-023, FR-031): the given amount, or everything left. The
 * refund is written down before Paymob is called, with the order locked, so two at once can never
 * send more than was paid.
 */
export async function refundCard(orderId: number, actor: string, amount?: number): Promise<RefundResult> {
  const started = await db.$transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    const payments = await tx.payment.findMany({ where: { orderId }, orderBy: { id: "desc" } });
    const { left } = cardMoney(payments);
    const charge = payments.find((p) => p.type === "charge" && p.status === "succeeded");
    const asked = amount ?? left;
    if (!charge?.gatewayRef || asked <= 0 || asked > left) return null;
    const refund = await tx.payment.create({ data: { orderId, type: "refund", amount: asked, reference: `refund-${randomUUID()}`, gatewayOrderId: charge.gatewayOrderId } });
    return { id: refund.id, amount: asked, transactionId: charge.gatewayRef, number: order.number };
  });
  if (!started) return "none";

  const answer = await refundTransaction(started.transactionId, started.amount);
  await settle(started.id, orderId, answer.outcome, actor, answer.transactionId, answer.detail);
  if (answer.outcome !== "refunded") console.error(`[payments] order ${started.number}: refund ${answer.outcome}: ${answer.detail}`);
  return answer.outcome;
}

/** Writes down how a refund ended, on the payment, the order and its history. */
async function settle(refundId: number, orderId: number, outcome: "refunded" | "failed" | "unknown", actor: string, transactionId: string | null, detail: string) {
  await db.$transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    const refund = await tx.payment.update({
      where: { id: refundId },
      data: {
        status: outcome === "refunded" ? "succeeded" : outcome === "failed" ? "failed" : "pending",
        gatewayRef: transactionId,
        rawResponse: { detail },
      },
    });
    const { charged, refunded } = cardMoney(await tx.payment.findMany({ where: { orderId } }));
    const money = `${formatAmount(refund.amount)} EGP`;
    const note = {
      refunded: `refunded ${money} to the card${transactionId ? ` · ${transactionId}` : ""}`,
      failed: `refund of ${money} failed · refund needed`,
      unknown: `refund of ${money} sent, no clear answer from Paymob · check the Paymob dashboard`,
    }[outcome];
    await tx.order.update({
      where: { id: orderId },
      data: {
        ...(outcome === "refunded" && { paymentStatus: refunded >= charged ? "refunded" : "partially_refunded" }),
        events: { create: { fromStatus: order.status, toStatus: order.status, actor, note } },
      },
    });
  });
}

import "server-only";
import { after } from "next/server";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "../db";
import { sendOrderUpdate } from "../order-update-email";

// The steps of a return (J-21), shared by the admin's actions and the order page's refund check.
// Not a server action: these run only after the caller checked who is asking.

type Tx = Prisma.TransactionClient;
type From = "requested" | "approved" | "received";

/**
 * Moves the return from `from` to its next status, and writes it in the order's history with who did
 * it. Null if someone else moved it meanwhile. `also` runs in the same transaction.
 */
export async function step(returnId: number, from: From[], data: Prisma.ReturnRequestUpdateManyMutationInput, actor: string, event: string, also?: (tx: Tx, orderId: number) => Promise<void>) {
  return db.$transaction(async (tx) => {
    const { count } = await tx.returnRequest.updateMany({ where: { id: returnId, status: { in: from } }, data });
    if (count === 0) return null;
    const r = await tx.returnRequest.findUniqueOrThrow({ where: { id: returnId }, select: { orderId: true, order: { select: { status: true } } } });
    await also?.(tx, r.orderId);
    await tx.orderEvent.create({ data: { orderId: r.orderId, fromStatus: r.order.status, toStatus: r.order.status, actor, note: event } });
    return r.orderId;
  });
}

/** Writes down that the return is refunded, and tells the customer. Null if it moved meanwhile. */
export async function markDone(returnId: number, amount: number, reference: string, actor: string, to: "card" | "bank" | "wallet") {
  const orderId = await step(
    returnId,
    ["received"],
    { status: "refunded", refundAmount: amount, refundReference: reference, refundedAt: new Date() },
    actor,
    `return #${returnId} refunded${to === "card" ? " to the card" : ` · ${reference}`}`,
  );
  if (orderId) after(() => sendOrderUpdate(orderId, { kind: "refunded", amount, to }, `return-${returnId}-refunded`));
  return orderId;
}

/**
 * A card refund of a return, settled on the order's page after Paymob gave no clear answer
 * (answerUnclearRefund): if it was refunded, the return is too.
 */
export async function finishReturnRefund(returnId: number, amount: number, actor: string): Promise<void> {
  await markDone(returnId, amount, "paymob", actor, "card");
}

export const withNote = (event: string, text: string) => (text ? `${event} · ${text}` : event);
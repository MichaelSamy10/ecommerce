"use server";

import { refresh, updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { db } from "../db";
import { sendOrderUpdate } from "../order-update-email";
import { isUnclear, refundCard } from "../refunds";
import { asAdmin, type AdminResult } from "./auth";
import { markDone, step, withNote } from "./return-steps";
import { returnAmount } from "./returns";

// What the store does with a return (J-21, FR-031). Each answers "moved" if the return is no longer
// as the page shows it, and the page then shows how it is now.

const id = z.number().int().positive();
const note = z.string().trim().max(500);

const moved = (): AdminResult => {
  refresh();
  return { ok: false, error: "moved" };
};

/** Approves a return: the customer can send the items back. The note is for the customer. */
export async function approveReturn(input: { id: number; note: string }): Promise<AdminResult> {
  return asAdmin(async (admin) => {
    const { id: returnId, note: text } = z.object({ id, note }).parse(input);
    const orderId = await step(returnId, ["requested"], { status: "approved", adminNote: text }, admin.id, withNote(`return #${returnId} approved`, text));
    if (!orderId) return moved();
    after(() => sendOrderUpdate(orderId, { kind: "return_approved", note: text }, `return-${returnId}-approved`));
    refresh();
    return { ok: true };
  });
}

/** Turns a return down, with a note that tells the customer why. */
export async function rejectReturn(input: { id: number; note: string }): Promise<AdminResult> {
  return asAdmin(async (admin) => {
    const { id: returnId, note: text } = z.object({ id, note }).parse(input);
    if (!text) return { ok: false, error: "returnNote" };
    const orderId = await step(returnId, ["requested", "approved"], { status: "rejected", adminNote: text }, admin.id, withNote(`return #${returnId} not accepted`, text));
    if (!orderId) return moved();
    after(() => sendOrderUpdate(orderId, { kind: "return_rejected", note: text }, `return-${returnId}-rejected`));
    refresh();
    return { ok: true };
  });
}

/** The items arrived. The ones in `restock` (return item ids) go back on sale. */
export async function receiveReturn(input: { id: number; restock: number[] }): Promise<AdminResult> {
  return asAdmin(async (admin) => {
    const { id: returnId, restock } = z.object({ id, restock: z.array(id).max(100) }).parse(input);
    let restocked = 0;
    const orderId = await step(returnId, ["approved"], { status: "received" }, admin.id, `return #${returnId} received`, async (tx) => {
      const items = await tx.returnItem.findMany({ where: { returnId, id: { in: restock } }, include: { orderItem: { select: { variantId: true } } } });
      for (const item of items) {
        const variantId = item.orderItem.variantId;
        if (!variantId) continue; // that size was deleted since
        await tx.variant.update({ where: { id: variantId }, data: { stockOnHand: { increment: item.quantity } } });
        await tx.returnItem.update({ where: { id: item.id }, data: { restocked: true } });
        restocked += item.quantity;
      }
    });
    if (!orderId) return moved();
    if (restocked > 0) updateTag("products");
    refresh();
    return { ok: true };
  });
}

/**
 * Card orders: sends the return's money back through Paymob. `byHand`: an admin already refunded it in
 * the Paymob dashboard, so it is only written down. A refusal leaves the return Received, to retry.
 */
export async function refundReturn(input: { id: number; byHand?: boolean }): Promise<AdminResult> {
  return asAdmin(async (admin) => {
    const { id: returnId, byHand } = z.object({ id, byHand: z.boolean().optional() }).parse(input);
    const r = await db.returnRequest.findUnique({
      where: { id: returnId },
      include: { items: { include: { orderItem: { select: { unitPrice: true } } } }, order: { select: { paymentMethod: true, payments: { where: { type: "refund" } } } } },
    });
    if (!r || r.status !== "received" || r.order.paymentMethod !== "card") return moved();
    // A refund without a clear answer may still pay out: settle it first, so nobody is refunded twice.
    if (r.order.payments.some(isUnclear)) return { ok: false, error: "refundUnclear" };
    const amount = returnAmount(r.items);
    const result = await refundCard(r.orderId, admin.id, { amount, byHand, returnId });
    if (result === "none") return { ok: false, error: "refundNone" };
    if (result !== "refunded") {
      refresh();
      return { ok: false, error: result === "failed" ? "refundFailed" : "refundUnclear" };
    }
    await markDone(returnId, amount, "paymob", admin.id, "card");
    refresh();
    return { ok: true };
  });
}

/** Cash orders: the store sent the money by bank or wallet, outside the site. Needs the transfer's reference. */
export async function markReturnRefunded(input: { id: number; reference: string }): Promise<AdminResult> {
  return asAdmin(async (admin) => {
    const { id: returnId, reference } = z.object({ id, reference: z.string().trim().max(100) }).parse(input);
    if (!reference) return { ok: false, error: "refundReference" };
    const r = await db.returnRequest.findUnique({ where: { id: returnId }, include: { items: { include: { orderItem: { select: { unitPrice: true } } } } } });
    if (!r || r.status !== "received" || r.refundMethod === "card") return moved();
    if (!(await markDone(returnId, returnAmount(r.items), reference, admin.id, r.refundMethod))) return moved();
    refresh();
    return { ok: true };
  });
}

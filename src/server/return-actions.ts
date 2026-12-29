"use server";

import { after } from "next/server";
import { ORDER_TOKEN } from "@/lib/account";
import { canReturn, checkReturn, MAX_PHOTOS, returnWindow, type ReturnErrors } from "@/lib/returns";
import { db } from "./db";
import { sendOrderUpdate } from "./order-update-email";
import { lockOrder } from "./payments";
import { readPhoto } from "./photos";
import { deleteOldRefundAccounts } from "./returns";
import { seal } from "./secret-box";

export type RequestReturnResult = { status: "requested" } | { status: "invalid"; errors: ReturnErrors } | { status: "closed" };

/**
 * Asks to send items back (S-21, FR-024). The form holds `details` (JSON) and up to 3 `photos`. The
 * order's secret is the permission. "closed": the window ended, or the items are already in a return.
 */
export async function requestReturn(token: string, form: FormData): Promise<RequestReturnResult> {
  if (typeof token !== "string" || !ORDER_TOKEN.test(token)) throw new Error("Bad return request");
  const order = await db.order.findUnique({ where: { accessToken: token }, select: { id: true, paymentMethod: true } });
  if (!order) throw new Error("No such order");

  const details = JSON.parse(String(form.get("details") ?? "null"));
  const card = order.paymentMethod === "card";
  const checked = checkReturn(card ? { ...details, method: "card" } : details);
  if (!checked.ok) return { status: "invalid", errors: checked.errors };
  const { items, reason, comment, method, account } = checked.value;
  if (!card && method === "card") return { status: "invalid", errors: { method: "required" } };

  const files = form.getAll("photos").filter((f): f is File => f instanceof File);
  if (files.length > MAX_PHOTOS) return { status: "invalid", errors: { photos: "photoCount" } };
  const photos = await Promise.all(files.map(readPhoto));
  if (photos.some((p) => p === null)) return { status: "invalid", errors: { photos: "photo" } };

  const id = await db.$transaction(async (tx) => {
    // Locked, so two requests at once can't return the same item twice.
    const o = await lockOrder(tx, order.id);
    const [settings, taken] = await Promise.all([
      tx.storeSettings.findUnique({ where: { id: 1 }, select: { returnWindowDays: true } }),
      tx.returnItem.groupBy({ by: ["orderItemId"], where: { return: { orderId: order.id } }, _sum: { quantity: true } }),
    ]);
    const lines = o.items.map((i) => ({ id: i.id, quantity: i.quantity, finalSale: i.isFinalSale, returned: taken.find((t) => t.orderItemId === i.id)?._sum.quantity ?? 0 }));
    if (returnWindow({ status: o.status, deliveredAt: o.deliveredAt, items: lines }, settings?.returnWindowDays ?? 14, new Date())?.state !== "open") return null;
    if (items.some((i) => i.quantity > canReturn(lines.find((l) => l.id === i.id) ?? { quantity: 0, finalSale: false, returned: 0 }))) return null;
    const created = await tx.returnRequest.create({
      data: {
        orderId: order.id,
        reason,
        comment,
        refundMethod: method,
        refundAccount: account ? seal(account) : null,
        items: { create: items.map((i) => ({ orderItemId: i.id, quantity: i.quantity })) },
        photos: { create: photos.flatMap((p) => (p ? [p] : [])) },
      },
      select: { id: true },
    });
    return created.id;
  });
  if (id === null) return { status: "closed" };

  after(async () => {
    await sendOrderUpdate(order.id, { kind: "return_requested" }, `return-${id}-requested`);
    await deleteOldRefundAccounts();
  });
  return { status: "requested" };
}

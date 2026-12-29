import "server-only";
import { db } from "../db";
import { loadOrder, type OrderStatus, type OrderSummary } from "../orders";
import { cardMoney, isUnclear } from "../refunds";

export type HistoryLine = {
  id: number;
  at: Date;
  /** the admin's name when it was one */
  who: { kind: "customer" | "system" | "admin"; name: string | null };
  /** null for a note or a payment that didn't change the status */
  status: OrderStatus | null;
  note: string | null;
};

/** `id` is the payment row of the refund. */
export type UnclearRefund = { state: "unclear"; amount: number; id: number };

export type AdminOrder = {
  order: OrderSummary;
  /** the only status it can move to now (FR-030) */
  next: "confirmed" | "shipped" | "delivered" | null;
  canCancel: boolean;
  codCollected: boolean;
  /** Paymob's id of the payment */
  paymobRef: string | null;
  refunded: number;
  /**
   * Card money to look after: "needed" was not given back yet, "unclear" was asked back but Paymob
   * gave no clear answer.
   */
  refund: { state: "needed"; amount: number } | UnclearRefund | null;
  history: HistoryLine[];
};

const NEXT: Partial<Record<OrderStatus, AdminOrder["next"]>> = { placed: "confirmed", confirmed: "shipped", shipped: "delivered" };

/** One order for the admin (S-32). Null if there is none with this number. */
export async function getAdminOrder(number: number): Promise<AdminOrder | null> {
  const [order, row] = await Promise.all([
    loadOrder({ number }),
    db.order.findUnique({ where: { number }, select: { codCollected: true, payments: { orderBy: { id: "asc" } }, events: { orderBy: { id: "desc" } } } }),
  ]);
  if (!order || !row) return null;

  const admins = await db.user.findMany({ where: { id: { in: [...new Set(row.events.map((e) => e.actor))] } }, select: { id: true, name: true } });
  const money = cardMoney(row.payments);
  const unclear = row.payments.find(isUnclear);
  return {
    order,
    next: NEXT[order.status] ?? null,
    canCancel: order.status in NEXT,
    codCollected: row.codCollected,
    paymobRef: row.payments.find((p) => p.type === "charge" && p.status === "succeeded")?.gatewayRef ?? null,
    refunded: money.refunded,
    refund: unclear ? { state: "unclear", amount: unclear.amount, id: unclear.id } : order.status === "cancelled" && money.left > 0 ? { state: "needed", amount: money.left } : null,
    history: row.events.map((e) => ({
      id: e.id,
      at: e.createdAt,
      who: { kind: e.actor === "customer" || e.actor === "system" ? e.actor : "admin", name: admins.find((a) => a.id === e.actor)?.name ?? null },
      status: e.fromStatus === e.toStatus ? null : e.toStatus,
      note: e.note,
    })),
  };
}

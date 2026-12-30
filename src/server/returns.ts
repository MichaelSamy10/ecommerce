import "server-only";
import { db } from "./db";

const KEEP_ACCOUNT_DAYS = 90;

/** Bank and wallet numbers are deleted 90 days after the refund, or after the return was turned down (NFR-006). */
export async function deleteOldRefundAccounts(): Promise<void> {
  const before = new Date(Date.now() - KEEP_ACCOUNT_DAYS * 86_400_000);
  await db.returnRequest.updateMany({
    where: { refundAccount: { not: null }, OR: [{ refundedAt: { lt: before } }, { status: "rejected", updatedAt: { lt: before } }] },
    data: { refundAccount: null },
  });
}

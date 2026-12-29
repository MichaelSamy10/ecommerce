import "server-only";
import { RESET_TOKEN } from "@/lib/account";
import { db } from "./db";
import { hashOf } from "./session";

/** Whether a reset link can still be used (J-10): under an hour old, and not used yet. */
export async function isResetLinkValid(token: string): Promise<boolean> {
  if (!RESET_TOKEN.test(token)) return false;
  const reset = await db.passwordReset.findUnique({ where: { tokenHash: hashOf(token) }, select: { expiresAt: true } });
  return reset !== null && reset.expiresAt > new Date();
}

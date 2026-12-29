import "server-only";
import { createHash } from "node:crypto";
import { countTry, PAUSE_MINUTES } from "@/lib/attempts";
import { db } from "./db";

// Kept per email, whether or not it has an account, so the pause doesn't reveal which emails do.
// Only a hash is stored: people sometimes type something else in the email field.
const keyOf = (email: string) => createHash("sha256").update(email).digest("hex");

/** Counts a sign-in try for this email. Returns the minutes left if sign-in is paused, else null. */
export async function takeSignInTry(email: string): Promise<number | null> {
  const key = keyOf(email);
  return db.$transaction(async (tx) => {
    await tx.signInAttempts.upsert({ where: { key }, create: { key, tries: [] }, update: {} });
    await tx.$queryRaw`SELECT key FROM sign_in_attempts WHERE key = ${key} FOR UPDATE`;
    const result = countTry(await tx.signInAttempts.findUniqueOrThrow({ where: { key } }), new Date());
    if (!result.allowed) return result.minutes;
    await tx.signInAttempts.update({ where: { key }, data: result.next });
    return null;
  });
}

/** After a right password the count starts again. */
export async function clearSignInTries(email: string): Promise<void> {
  await db.signInAttempts.deleteMany({ where: { key: keyOf(email) } });
}

export async function deleteOldSignInTries(): Promise<void> {
  await db.signInAttempts.deleteMany({ where: { updatedAt: { lt: new Date(Date.now() - 2 * PAUSE_MINUTES * 60_000) } } });
}

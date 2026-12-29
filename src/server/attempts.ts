import "server-only";
import { createHash } from "node:crypto";
import { countTry, PAUSE_MINUTES } from "@/lib/attempts";
import { db } from "./db";

/** What is being tried. Each has its own count. */
type Kind = "sign-in" | "reset" | "password" | "track-number" | "track-mobile";

// For sign-in, kept per email whether or not it has an account, so the pause doesn't reveal which
// emails do. Only a hash is stored: people sometimes type something else in the email field.
const keyOf = (kind: Kind, who: string) => `${kind}:${createHash("sha256").update(who).digest("hex")}`;

/** Counts a try. Returns the minutes left if this is paused (5 tries in 15 minutes), else null. */
export async function takeTry(kind: Kind, who: string): Promise<number | null> {
  const key = keyOf(kind, who);
  return db.$transaction(async (tx) => {
    await tx.signInAttempts.upsert({ where: { key }, create: { key, tries: [] }, update: {} });
    await tx.$queryRaw`SELECT key FROM sign_in_attempts WHERE key = ${key} FOR UPDATE`;
    const result = countTry(await tx.signInAttempts.findUniqueOrThrow({ where: { key } }), new Date());
    if (!result.allowed) return result.minutes;
    await tx.signInAttempts.update({ where: { key }, data: result.next });
    return null;
  });
}

/** After a success the count starts again. */
export async function clearTries(kind: Kind, who: string): Promise<void> {
  await db.signInAttempts.deleteMany({ where: { key: keyOf(kind, who) } });
}

export async function deleteOldTries(): Promise<void> {
  await db.signInAttempts.deleteMany({ where: { updatedAt: { lt: new Date(Date.now() - 2 * PAUSE_MINUTES * 60_000) } } });
}

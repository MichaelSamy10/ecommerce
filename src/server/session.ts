import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { io } from "next/cache";
import { cookies } from "next/headers";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";

/** A signed-in browser holds a random token in this cookie, for 30 days (J-08). */
export const SESSION_COOKIE = "dw_session";
const SESSION_DAYS = 30;
/** An admin who hasn't opened anything for this long is signed out (FR-027). */
const ADMIN_IDLE_MS = 8 * 60 * 60 * 1000;

/** Tokens are stored only as a hash. */
export const hashOf = (token: string) => createHash("sha256").update(token).digest("hex");

async function readToken(): Promise<string | null> {
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : null;
}

export type CurrentUser = { id: string; name: string; email: string; mobile: string; marketingOptIn: boolean; role: "customer" | "admin" };

/**
 * The signed-in customer, or null for a guest. Reads the cookie, so use it inside <Suspense>.
 * Looked up once per request, and always in the database: signing out works at once.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = await readToken();
  if (!token) return null;
  // The expiry checks below read the clock: keep them out of every prerender.
  await io();
  const session = await db.session.findUnique({
    where: { tokenHash: hashOf(token) },
    select: { id: true, expiresAt: true, lastSeenAt: true, user: { select: { id: true, name: true, email: true, mobile: true, marketingOptIn: true, status: true, role: true } } },
  });
  if (!session || session.expiresAt < new Date() || session.user.status !== "active") return null;
  const { id, name, email, mobile, marketingOptIn, role } = session.user;
  if (role === "admin") {
    const idle = Date.now() - session.lastSeenAt.getTime();
    if (idle > ADMIN_IDLE_MS) return null;
    if (idle > 60_000) await db.session.updateMany({ where: { id: session.id }, data: { lastSeenAt: new Date() } });
  }
  return { id, name, email, mobile, marketingOptIn, role };
});

/** Records a new session; give the returned token to `writeSession` once it is saved. */
export async function createSession(tx: Prisma.TransactionClient, userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await tx.session.create({ data: { tokenHash: hashOf(token), userId, expiresAt } });
  return token;
}

export async function writeSession(token: string): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

/** Signs this browser out; the customer's other browsers stay signed in. */
export async function endSession(): Promise<void> {
  const token = await readToken();
  if (token) await db.session.deleteMany({ where: { tokenHash: hashOf(token) } });
  (await cookies()).delete(SESSION_COOKIE);
}

/** Signs the customer out everywhere except in this browser. */
export async function endOtherSessions(userId: string): Promise<void> {
  const token = await readToken();
  await db.session.deleteMany({ where: { userId, ...(token && { tokenHash: { not: hashOf(token) } }) } });
}

export async function deleteExpiredSessions(): Promise<void> {
  await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
}

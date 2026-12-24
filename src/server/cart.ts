import "server-only";
import { randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { db } from "./db";

/** Guest carts are found by a random token in this cookie, kept for 30 days (FR-010). */
export const CART_COOKIE = "dw_cart";
const CART_DAYS = 30;

/** Reads the guest token, ignoring values that can't be one of ours. */
export async function readCartToken(): Promise<string | null> {
  const value = (await cookies()).get(CART_COOKIE)?.value;
  return value && /^[A-Za-z0-9_-]{32,64}$/.test(value) ? value : null;
}

export function newCartToken(): string {
  return randomBytes(24).toString("base64url");
}

/** (Re)sets the cookie, so 30 days count from the last change to the cart. */
export async function writeCartToken(token: string): Promise<void> {
  (await cookies()).set(CART_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: CART_DAYS * 24 * 60 * 60,
  });
}

/** Items (sum of quantities) in the cart with this guest token. */
export async function countCartItems(token: string | null): Promise<number> {
  if (!token) return 0;
  const sum = await db.cartItem.aggregate({
    where: { cart: { guestToken: token } },
    _sum: { quantity: true },
  });
  return sum._sum.quantity ?? 0;
}

/** Items in this browser's cart, for the header badge (S-01). Read once per request. */
export const getCartCount = cache(async (): Promise<number> => countCartItems(await readCartToken()));

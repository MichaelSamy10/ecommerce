import "server-only";
import { randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { Prisma } from "@/generated/prisma/client";
import { EMPTY_CART, summarise, type CartData, type CartLine } from "@/lib/cart";
import { availableUnits } from "@/lib/stock";
import { db } from "./db";
import { getCurrentUser } from "./session";

/** Guest carts are found by a random token in this cookie, kept for 30 days (FR-010). */
export const CART_COOKIE = "dw_cart";
const CART_DAYS = 30;

/** Reads the cookie, ignoring values that can't be one of ours. */
async function readCookie(): Promise<string | null> {
  const value = (await cookies()).get(CART_COOKIE)?.value;
  return value && /^[A-Za-z0-9_-]{32,64}$/.test(value) ? value : null;
}

/**
 * The token of the cart to use: a customer's cart is found by their account, on any device, and a
 * guest's by the cookie (FR-010). A cookie never opens a cart that belongs to an account.
 */
export const readCartToken = cache(async (): Promise<string | null> => {
  const [token, user] = await Promise.all([readCookie(), getCurrentUser()]);
  if (user) {
    const own = await db.cart.findUnique({ where: { userId: user.id }, select: { guestToken: true } });
    if (own) return own.guestToken;
  }
  if (!token) return null;
  // A customer who signed up before carts moved to the account still has theirs in the cookie.
  const cart = await db.cart.findUnique({ where: { guestToken: token }, select: { userId: true } });
  return cart?.userId ? null : token;
});

export function newCartToken(): string {
  return randomBytes(24).toString("base64url");
}

/** (Re)sets a guest's cookie, so 30 days count from the last change. Customers don't need one. */
export async function writeCartToken(token: string): Promise<void> {
  if (await getCurrentUser()) return;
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

// ---------------------------------------------------------------- signing in (J-09, FR-010)

/**
 * Moves this browser's guest cart to the account. If the account already has a cart, quantities are
 * added up; what is above the stock is lowered and flagged when the cart opens (see loadCart).
 * Returns true if items saved earlier joined the guest's. Call `forgetGuestCart` once it is saved.
 */
export async function mergeGuestCart(tx: Prisma.TransactionClient, userId: string): Promise<boolean> {
  const token = await readCookie();
  if (!token) return false;
  // One sign-in at a time per customer, and nobody changes the guest cart meanwhile.
  await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
  await tx.$queryRaw`SELECT id FROM carts WHERE guest_token = ${token} FOR UPDATE`;
  const guest = await tx.cart.findUnique({ where: { guestToken: token }, include: { items: true } });
  if (!guest || guest.userId) return false;
  const own = await tx.cart.findUnique({ where: { userId }, include: { items: true } });
  if (!own) {
    await tx.cart.update({ where: { id: guest.id }, data: { userId } });
    return false;
  }

  for (const item of guest.items) {
    const same = own.items.find((i) => i.variantId === item.variantId);
    if (same) {
      await tx.cartItem.update({ where: { id: same.id }, data: { quantity: Math.min(same.quantity + item.quantity, 99), loweredFrom: null } });
    } else await tx.cartItem.update({ where: { id: item.id }, data: { cartId: own.id } });
  }
  // The delivery details just typed are newer than the saved ones.
  await tx.cart.update({
    where: { id: own.id },
    data: { updatedAt: new Date(), ...(guest.delivery !== null && { delivery: guest.delivery as Prisma.InputJsonValue }) },
  });
  // A card payment still open for the guest cart must empty this one when it is paid.
  await tx.payment.updateMany({ where: { cartToken: token }, data: { cartToken: own.guestToken } });
  await tx.cart.delete({ where: { id: guest.id } });
  return own.items.length > 0 && guest.items.length > 0;
}

export async function forgetGuestCart(): Promise<void> {
  (await cookies()).delete(CART_COOKIE);
}

// ---------------------------------------------------------------- the cart page (S-07, J-05)


/**
 * The cart with prices and stock checked again (FR-011). Quantities above the stock left are
 * lowered to it and saved, and the line says so. Lines that sold out or were removed stay, flagged,
 * until the shopper removes them. Checkout passes `save: false` and opens the cart page instead, so
 * a lowered quantity is never missed.
 */
export async function loadCart(token: string | null, { save = true } = {}): Promise<CartData> {
  if (!token) return EMPTY_CART;
  const cart = await db.cart.findUnique({
    where: { guestToken: token },
    include: {
      items: {
        orderBy: { addedAt: "asc" },
        include: {
          variant: {
            include: {
              product: {
                include: {
                  category: { include: { parent: true } },
                  images: { orderBy: { sortOrder: "asc" } },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!cart) return EMPTY_CART;

  const lowered: { id: number; quantity: number; loweredFrom: number }[] = [];
  const lines = cart.items.map((item): CartLine => {
    const v = item.variant;
    const p = v.product;
    const dept = p.category.parent ?? p.category;
    const onSale = p.status === "published" && p.category.isActive && dept.isActive;
    const available = onSale ? availableUnits(v) : 0;
    let quantity = item.quantity;
    // Lowered on an earlier visit: still said here, while it is true. Checkout only stops for new ones.
    let loweredFrom = save && quantity === available ? item.loweredFrom : null;
    if (available > 0 && quantity > available) {
      loweredFrom = quantity;
      quantity = available;
      lowered.push({ id: item.id, quantity, loweredFrom });
    }
    const img = p.images.find((i) => i.colourEn === v.colourEn) ?? p.images[0];
    return {
      id: item.id,
      slug: p.slug,
      name: { ar: p.nameAr, en: p.nameEn },
      colour: { ar: v.colourAr, en: v.colourEn },
      size: v.size,
      image: img ? { url: img.url, alt: { ar: img.altAr, en: img.altEn } } : null,
      price: p.price,
      previousPrice: item.unitPrice !== p.price ? item.unitPrice : null,
      quantity,
      available,
      unavailable: available === 0,
      loweredFrom,
    };
  });

  if (save && lowered.length > 0) {
    await db.$transaction(
      lowered.map((l) => db.cartItem.update({ where: { id: l.id }, data: { quantity: l.quantity, loweredFrom: l.loweredFrom } })),
    );
  }
  return summarise(lines);
}

/** Checkout needs items, all still available and in the quantities asked for (FR-011). */
export const readyForCheckout = (cart: CartData) =>
  cart.lines.length > 0 && !cart.blocked && cart.lines.every((l) => l.loweredFrom === null);

/**
 * Deletes guest carts nobody has changed for 30 days: their cookie has expired, so no one can
 * open them again. Runs now and then when a new cart is created.
 */
export async function deleteStaleCarts(): Promise<number> {
  const before = new Date(Date.now() - CART_DAYS * 24 * 60 * 60 * 1000);
  const { count } = await db.cart.deleteMany({ where: { userId: null, updatedAt: { lt: before } } });
  return count;
}

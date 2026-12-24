import "server-only";
import { randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { EMPTY_CART, summarise, type CartData, type CartLine } from "@/lib/cart";
import { availableUnits } from "@/lib/stock";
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

// ---------------------------------------------------------------- the cart page (S-07, J-05)


/**
 * The cart with prices and stock checked again (FR-011). Quantities above the stock left are
 * lowered to it and saved, and the line says so. Lines that sold out or were removed stay, flagged,
 * until the shopper removes them.
 */
export async function loadCart(token: string | null): Promise<CartData> {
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

  const lowered: { id: number; quantity: number }[] = [];
  const lines = cart.items.map((item): CartLine => {
    const v = item.variant;
    const p = v.product;
    const dept = p.category.parent ?? p.category;
    const onSale = p.status === "published" && p.category.isActive && dept.isActive;
    const available = onSale ? availableUnits(v) : 0;
    let quantity = item.quantity;
    let loweredFrom: number | null = null;
    if (available > 0 && quantity > available) {
      loweredFrom = quantity;
      quantity = available;
      lowered.push({ id: item.id, quantity });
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

  if (lowered.length > 0) {
    await db.$transaction(
      lowered.map((l) => db.cartItem.update({ where: { id: l.id }, data: { quantity: l.quantity } })),
    );
  }
  return summarise(lines);
}


/**
 * Deletes guest carts nobody has changed for 30 days: their cookie has expired, so no one can
 * open them again. Runs now and then when a new cart is created.
 */
export async function deleteStaleCarts(): Promise<number> {
  const before = new Date(Date.now() - CART_DAYS * 24 * 60 * 60 * 1000);
  const { count } = await db.cart.deleteMany({ where: { userId: null, updatedAt: { lt: before } } });
  return count;
}

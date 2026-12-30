"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { addableQuantity, availableUnits } from "@/lib/stock";
import { countCartItems, deleteStaleCarts, newCartToken, readCartToken, writeCartToken } from "./cart";
import { db } from "./db";
import { getCurrentUser } from "./session";

export type AddToCartResult = {
  /**
   * added: everything asked for went in. limit: stock allowed fewer (maybe none) because of what is
   * already in the cart. soldOut: the size sold out meanwhile. unavailable: the product was removed.
   */
  status: "added" | "limit" | "soldOut" | "unavailable";
  added: number;
  /** this variant's quantity in the cart afterwards */
  inCart: number;
  /** units in stock right now */
  available: number;
  /** items in the whole cart afterwards, for the header badge */
  count: number;
};

const input = z.object({
  variantId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(99),
});

/** Adds a colour and size to this browser's cart, capped at available stock (FR-009). */
export async function addToCart(variantId: number, quantity: number): Promise<AddToCartResult> {
  const parsed = input.safeParse({ variantId, quantity });
  if (!parsed.success) throw new Error("Invalid cart request");

  const variant = await db.variant.findUnique({
    where: { id: parsed.data.variantId },
    include: { product: { include: { category: { include: { parent: true } } } } },
  });
  const product = variant?.product;
  const dept = product?.category.parent ?? product?.category;
  if (!variant || !product || product.status !== "published" || !product.category.isActive || !dept?.isActive) {
    return { status: "unavailable", added: 0, inCart: 0, available: 0, count: await countCartItems(await readCartToken()) };
  }

  const available = availableUnits(variant);
  const user = await getCurrentUser();
  let token = await readCartToken();
  let cart = token ? await db.cart.findUnique({ where: { guestToken: token } }) : null;
  const existing = cart
    ? await db.cartItem.findUnique({ where: { cartId_variantId: { cartId: cart.id, variantId: variant.id } } })
    : null;
  const inCartBefore = existing?.quantity ?? 0;
  const add = addableQuantity(parsed.data.quantity, available, inCartBefore);

  if (add > 0) {
    if (user && !cart) {
      // Two quick taps make one cart: the account can only have one.
      cart = await db.cart.upsert({ where: { userId: user.id }, create: { userId: user.id, guestToken: newCartToken() }, update: {} });
      token = cart.guestToken;
    }
    if (!token || !cart) {
      token = newCartToken();
      // A new cart is a good moment to clear out carts abandoned for 30 days, after responding.
      after(() => deleteStaleCarts().catch(() => {}));
    }
    await db.cart.upsert({
      where: { guestToken: token },
      create: { guestToken: token, items: { create: { variantId: variant.id, quantity: add, unitPrice: product.price } } },
      update: {
        ...(user && { userId: user.id }),
        items: {
          upsert: {
            where: { cartId_variantId: { cartId: cart?.id ?? 0, variantId: variant.id } },
            create: { variantId: variant.id, quantity: add, unitPrice: product.price },
            update: { quantity: { increment: add }, unitPrice: product.price, loweredFrom: null },
          },
        },
      },
    });
    await writeCartToken(token);
    // Re-renders the header's cart count on the current page.
    refresh();
  }

  const status = available === 0 ? "soldOut" : add === parsed.data.quantity ? "added" : "limit";
  return { status, added: add, inCart: inCartBefore + add, available, count: await countCartItems(token) };
}

const lineInput = z.object({ itemId: z.number().int().positive(), quantity: z.number().int().min(1).max(99) });

/** The cart line with this id, only if it is in this browser's cart. */
async function ownLine(itemId: number) {
  const token = await readCartToken();
  if (!token) return null;
  const item = await db.cartItem.findUnique({ where: { id: itemId }, include: { cart: true, variant: true } });
  return item && item.cart.guestToken === token ? { item, token } : null;
}

/**
 * Changes a line's quantity on the cart page (J-05), capped at the stock left. The page and the
 * header count re-render with the new totals.
 */
export async function updateCartLine(itemId: number, quantity: number): Promise<void> {
  const parsed = lineInput.safeParse({ itemId, quantity });
  if (!parsed.success) throw new Error("Invalid cart request");
  const own = await ownLine(parsed.data.itemId);
  if (!own) return refresh();

  const available = availableUnits(own.item.variant);
  const next = Math.min(parsed.data.quantity, Math.max(available, 1));
  await db.$transaction([
    db.cartItem.update({ where: { id: own.item.id }, data: { quantity: next, loweredFrom: null } }),
    db.cart.update({ where: { id: own.item.cartId }, data: { updatedAt: new Date() } }),
  ]);
  await writeCartToken(own.token);
  refresh();
}

/** Removes a line from the cart (J-05). */
export async function removeCartLine(itemId: number): Promise<void> {
  const parsed = lineInput.shape.itemId.safeParse(itemId);
  if (!parsed.success) throw new Error("Invalid cart request");
  const own = await ownLine(parsed.data);
  if (own) {
    await db.$transaction([
      db.cartItem.delete({ where: { id: own.item.id } }),
      db.cart.update({ where: { id: own.item.cartId }, data: { updatedAt: new Date() } }),
    ]);
    await writeCartToken(own.token);
  }
  refresh();
}

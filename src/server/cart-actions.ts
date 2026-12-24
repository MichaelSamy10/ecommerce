"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { addableQuantity, availableUnits } from "@/lib/stock";
import { countCartItems, newCartToken, readCartToken, writeCartToken } from "./cart";
import { db } from "./db";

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
  let token = await readCartToken();
  const cart = token ? await db.cart.findUnique({ where: { guestToken: token } }) : null;
  const existing = cart
    ? await db.cartItem.findUnique({ where: { cartId_variantId: { cartId: cart.id, variantId: variant.id } } })
    : null;
  const inCartBefore = existing?.quantity ?? 0;
  const add = addableQuantity(parsed.data.quantity, available, inCartBefore);

  if (add > 0) {
    if (!token || !cart) token = newCartToken();
    await db.cart.upsert({
      where: { guestToken: token },
      create: { guestToken: token, items: { create: { variantId: variant.id, quantity: add, unitPrice: product.price } } },
      update: {
        items: {
          upsert: {
            where: { cartId_variantId: { cartId: cart?.id ?? 0, variantId: variant.id } },
            create: { variantId: variant.id, quantity: add, unitPrice: product.price },
            update: { quantity: { increment: add }, unitPrice: product.price },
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

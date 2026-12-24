import type { Localized } from "@/server/catalog";

/** Cart page data (S-07, J-05), shared by the server and the cart page's instant updates. */

export type CartLine = {
  id: number;
  slug: string;
  name: Localized;
  colour: Localized;
  size: string;
  image: { url: string; alt: Localized } | null;
  /** price now, in piastres */
  price: number;
  /** price when it was added, if different from now (FR-011: "Price changed") */
  previousPrice: number | null;
  quantity: number;
  /** units in stock now */
  available: number;
  /** the product was removed, unpublished, or this colour and size sold out */
  unavailable: boolean;
  /** the quantity was lowered to the stock left, from this many */
  loweredFrom: number | null;
};

export type CartData = {
  lines: CartLine[];
  /** items counted in the header badge */
  count: number;
  /** of the lines that can be bought */
  subtotal: number;
  /** checkout waits until unavailable lines are removed */
  blocked: boolean;
};

export const EMPTY_CART: CartData = { lines: [], count: 0, subtotal: 0, blocked: false };

/** Totals for these lines: unavailable lines don't count toward the subtotal and block checkout. */
export function summarise(lines: CartLine[]): CartData {
  const buyable = lines.filter((l) => !l.unavailable);
  return {
    lines,
    count: lines.reduce((n, l) => n + l.quantity, 0),
    subtotal: buyable.reduce((n, l) => n + l.price * l.quantity, 0),
    blocked: lines.some((l) => l.unavailable),
  };
}

/** The lines after changing one line's quantity (or removing it with quantity 0), for instant totals. */
export function withLineQuantity(cart: CartData, id: number, quantity: number): CartData {
  const lines = cart.lines
    .map((l) => (l.id === id ? { ...l, quantity, loweredFrom: null } : l))
    .filter((l) => l.quantity > 0);
  return summarise(lines);
}

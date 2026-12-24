/** Stock rules shared by the product page and the cart (FR-007, FR-009). */

/** At this many units or fewer the product page says "Only N left". */
export const LOW_STOCK = 5;

export type StockStatus = "out" | "low" | "in";

export function stockStatus(available: number): StockStatus {
  if (available <= 0) return "out";
  return available <= LOW_STOCK ? "low" : "in";
}

/** Units that can be sold now: on hand minus those held by placed orders. */
export function availableUnits(v: { stockOnHand: number; stockReserved: number }): number {
  return Math.max(0, v.stockOnHand - v.stockReserved);
}

/** How many of `requested` can go into the cart when `inCart` are already there. Never negative. */
export function addableQuantity(requested: number, available: number, inCart: number): number {
  return Math.max(0, Math.min(requested, available - inCart));
}

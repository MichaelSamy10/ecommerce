/** Money is stored in piastres (whole numbers, 1 EGP = 100). */
export type Piastres = number;

// Western digits in both languages (A8), so always format with en-US.
const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const fractional = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 125000 → "1,250"; 125050 → "1,250.50". The currency label comes from the translation files. */
export function formatAmount(piastres: Piastres): string {
  if (!Number.isInteger(piastres)) throw new Error(`Money must be whole piastres, got ${piastres}`);
  return piastres % 100 === 0 ? whole.format(piastres / 100) : fractional.format(piastres / 100);
}

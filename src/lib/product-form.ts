import { colourKey, compareSizes } from "./listing";
import { parseEgp, type Piastres } from "./money";
import { westernDigits } from "./checkout";

/** The product editor's rules (S-29, FR-028), shared by the form and the server. */

export type ProductPhoto = { url: string; /** the colour it shows (ProductInputColour.key), if any */ colour: string | null };
export type ProductInputColour = { key: string; nameEn: string; nameAr: string; hex: string };
export type ProductInputVariant = {
  /** null until it is saved */
  id: number | null;
  colour: string;
  size: string;
  sku: string;
  stock: string;
  /** the stock when the editor opened, to notice orders shipped meanwhile */
  stockBefore: number | null;
};
/** What the editor holds: text as typed. */
export type ProductInput = {
  nameEn: string; nameAr: string; descriptionEn: string; descriptionAr: string; materialCareEn: string; materialCareAr: string;
  categoryId: number | null;
  productType: string | null;
  price: string;
  compareAt: string;
  isFinalSale: boolean;
  photos: ProductPhoto[];
  colours: ProductInputColour[];
  sizes: string[];
  variants: ProductInputVariant[];
};

export type CheckedProduct = Omit<ProductInput, "price" | "compareAt" | "variants"> & {
  price: Piastres;
  compareAt: Piastres | null;
  variants: (Omit<ProductInputVariant, "stock"> & { stock: number })[];
};

/** Error codes by field: "nameEn", "colour:c1", "sku:c1|M", "stock:c1|M"... translated in admin.productErrors. */
export type ProductErrors = Record<string, string>;

export const variantKey = (v: { colour: string; size: string }) => `${v.colour}|${v.size}`;
export const MAX_PRODUCT_PHOTOS = 12;

/** "٢٠" or " 20 " → 20. Null unless it is a whole number from 0. */
export function parseStock(text: string): number | null {
  const v = westernDigits(text).trim();
  return /^\d{1,6}$/.test(v) ? Number(v) : null;
}

export const cleanSku = (sku: string) => sku.trim().toUpperCase();

/**
 * Checks a product. A draft can be unfinished: it needs a name, and what is filled in must make
 * sense. To be on the store it needs everything a shopper sees.
 */
export function checkProduct(input: ProductInput, publish: boolean): { ok: true; value: CheckedProduct } | { ok: false; errors: ProductErrors } {
  const errors: ProductErrors = {};
  const texts = ["nameEn", "nameAr", "descriptionEn", "descriptionAr", "materialCareEn", "materialCareAr"] as const;
  const clean = Object.fromEntries(texts.map((f) => [f, String(input[f]).trim()])) as Record<(typeof texts)[number], string>;
  for (const f of texts) if (clean[f].length > (f.startsWith("name") ? 120 : 3000)) errors[f] = "tooLong";
  if (publish) for (const f of ["nameEn", "nameAr"] as const) if (!clean[f]) errors[f] = "required";
  if (!clean.nameEn && !clean.nameAr) errors.nameEn = "required";
  if (input.categoryId === null) errors.category = "required";

  const price = input.price.trim() ? parseEgp(input.price) : 0;
  if (price === null || (publish && price === 0)) errors.price = "price";
  const compareAt = input.compareAt.trim() ? parseEgp(input.compareAt) : null;
  if (input.compareAt.trim() && (compareAt === null || compareAt <= (price ?? 0))) errors.compareAt = "compareAt";

  if (input.photos.length > MAX_PRODUCT_PHOTOS) errors.photos = "photoCount";
  else if (publish && input.photos.length === 0) errors.photos = "noPhotos";

  const seen = new Set<string>();
  const colours = input.colours.map((c) => ({ ...c, nameEn: c.nameEn.trim(), nameAr: c.nameAr.trim() }));
  for (const c of colours) {
    const key = colourKey(c.nameEn);
    if (!c.nameEn || !c.nameAr) errors[`colour:${c.key}`] = "colourNames";
    else if (!key) errors[`colour:${c.key}`] = "colourEnglish";
    else if (seen.has(key)) errors[`colour:${c.key}`] = "colourTwice";
    else if (!/^#[0-9a-f]{6}$/i.test(c.hex)) errors[`colour:${c.key}`] = "colourNames";
    seen.add(key);
  }
  if (publish && colours.length === 0) errors.colours = "noColours";
  if (publish && input.sizes.length === 0) errors.sizes = "noSizes";
  const sizes = [...input.sizes].sort(compareSizes);

  // Exactly one row for each colour and size.
  const skus = new Set<string>();
  const variants: CheckedProduct["variants"] = [];
  for (const c of colours) {
    for (const size of sizes) {
      const v = input.variants.find((x) => x.colour === c.key && x.size === size);
      const key = `${c.key}|${size}`;
      const sku = cleanSku(v?.sku ?? "");
      const stock = parseStock(v?.stock ?? "");
      if (!sku) errors[`sku:${key}`] = "required";
      else if (sku.length > 40) errors[`sku:${key}`] = "tooLong";
      else if (skus.has(sku)) errors[`sku:${key}`] = "skuUsed";
      if (stock === null) errors[`stock:${key}`] = "stock";
      skus.add(sku);
      variants.push({ id: v?.id ?? null, colour: c.key, size, sku, stock: stock ?? 0, stockBefore: v?.stockBefore ?? null });
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { ...input, ...clean, colours, sizes, variants, price: price!, compareAt } };
}

/** "Wide linen dress", "Olive green", "M" → "WLD-OLI-M", a first SKU to edit. */
export function suggestSku(name: string, colour: string, size: string): string {
  const letters = (s: string) => s.replace(/[^a-z0-9 ]/gi, "").trim();
  const initials = letters(name).split(/\s+/).map((w) => w[0] ?? "").join("").slice(0, 5);
  return [initials, letters(colour).replace(/\s/g, "").slice(0, 3), letters(size)].filter(Boolean).join("-").toUpperCase();
}

/** "Women's Linen Dress" → "womens-linen-dress". Empty for a name without Latin letters. */
export const slugify = (name: string) =>
  name.normalize("NFKD").toLowerCase().replace(/[’'\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

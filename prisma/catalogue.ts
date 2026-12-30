/** The departments and size charts of the sample catalogue, shared by the seed and `npm run catalogue:add`. */
import type { SeedProduct } from "./products";

export const EGP = (n: number) => n * 100;

// ---------------------------------------------------------------- categories
export const departments = [
  {
    slug: "women", nameAr: "نساء", nameEn: "Women", imageUrl: "/images/products/5706274.jpg",
    children: [
      { slug: "dresses", nameAr: "فساتين", nameEn: "Dresses" },
      { slug: "tops", nameAr: "بلوزات وتريكو", nameEn: "Tops and knitwear" },
      { slug: "trousers", nameAr: "بناطيل وجيبات", nameEn: "Trousers and skirts" },
      { slug: "coats", nameAr: "جواكت وبلاطي", nameEn: "Jackets and coats" },
    ],
  },
  {
    slug: "men", nameAr: "رجال", nameEn: "Men", imageUrl: "/images/products/22441297.jpg",
    children: [
      { slug: "shirts", nameAr: "قمصان", nameEn: "Shirts" },
      { slug: "t-shirts", nameAr: "تيشيرتات وبولو", nameEn: "T-shirts and polos" },
      { slug: "hoodies", nameAr: "هوديز وتريكو", nameEn: "Hoodies and knitwear" },
      { slug: "jackets", nameAr: "جواكت", nameEn: "Jackets" },
      { slug: "trousers", nameAr: "بناطيل", nameEn: "Trousers" },
    ],
  },
  {
    slug: "kids", nameAr: "أطفال", nameEn: "Kids", imageUrl: "/images/products/28259757.jpg",
    children: [
      { slug: "t-shirts", nameAr: "ملابس أطفال", nameEn: "Kids’ clothes" },
      { slug: "baby", nameAr: "بيبي", nameEn: "Baby" },
    ],
  },
];

// ---------------------------------------------------------------- size charts (FR-008), cm
// One chart per product type: the measurement columns, then one row of values per size.
const sizeCharts: Record<string, { columns: string[]; rows: [string, ...number[]][] }> = {
  "women-dresses": {
    columns: ["bust", "waist", "hips", "length"],
    rows: [["XS", 80, 62, 88, 112], ["S", 84, 66, 92, 113], ["M", 88, 70, 96, 114], ["L", 94, 76, 102, 115], ["XL", 100, 82, 108, 116]],
  },
  "women-tops": {
    columns: ["bust", "waist", "length"],
    rows: [["XS", 82, 64, 58], ["S", 86, 68, 59], ["M", 90, 72, 60], ["L", 96, 78, 62], ["XL", 102, 84, 64]],
  },
  "women-bottoms": {
    columns: ["waist", "hips", "inseam"],
    rows: [["XS", 62, 88, 76], ["S", 66, 92, 77], ["M", 70, 96, 78], ["L", 76, 102, 79], ["XL", 82, 108, 80]],
  },
  "men-tops": {
    columns: ["chest", "shoulder", "length"],
    rows: [["S", 96, 44, 72], ["M", 102, 46, 74], ["L", 108, 48, 76], ["XL", 114, 50, 78], ["XXL", 120, 52, 80]],
  },
  "men-outerwear": {
    columns: ["chest", "sleeve", "length"],
    rows: [["S", 100, 62, 66], ["M", 106, 63, 68], ["L", 112, 64, 70], ["XL", 118, 65, 72], ["XXL", 124, 66, 74]],
  },
  "women-outerwear": {
    columns: ["bust", "waist", "sleeve", "length"],
    rows: [["XS", 88, 74, 59, 82], ["S", 92, 78, 60, 83], ["M", 96, 82, 61, 84], ["L", 102, 88, 62, 86], ["XL", 108, 94, 63, 88]],
  },
  "men-bottoms": {
    columns: ["waist", "hips", "inseam"],
    rows: [["S", 76, 94, 79], ["M", 82, 100, 80], ["L", 88, 106, 81], ["XL", 94, 112, 82], ["XXL", 100, 118, 82]],
  },
  "kids-baby": {
    columns: ["height", "chest", "length"],
    rows: [["3M", 62, 42, 40], ["6M", 68, 44, 44], ["9M", 74, 46, 48], ["12M", 80, 48, 52]],
  },
  "kids-tops": {
    columns: ["height", "chest", "length"],
    rows: [["4Y", 104, 56, 42], ["6Y", 116, 60, 46], ["8Y", 128, 64, 50], ["10Y", 140, 68, 54]],
  },
};

export const sizeChartRows = Object.entries(sizeCharts).map(([productType, c]) => ({
  productType,
  rows: { columns: c.columns, rows: c.rows.map(([size, ...values]) => ({ size, values })) },
}));

/** A published product with its photos and variants, ready for `prisma.product.create`. */
export function productData(p: SeedProduct, categoryId: number, createdAt: Date) {
  return {
    slug: p.slug,
    publishedAt: new Date(),
    categoryId,
    nameAr: p.nameAr, nameEn: p.nameEn,
    descriptionAr: p.descriptionAr, descriptionEn: p.descriptionEn,
    materialCareAr: p.materialCareAr, materialCareEn: p.materialCareEn,
    price: EGP(p.price), compareAtPrice: p.compareAt ? EGP(p.compareAt) : null,
    productType: p.productType,
    isFinalSale: p.isFinalSale ?? false,
    status: "published" as const,
    createdAt,
    images: {
      create: p.colours
        .flatMap((c) => c.images.map((url) => ({ url, colour: c })))
        .map(({ url, colour: c }, k) => ({
          url, altEn: `${p.nameEn}, ${c.en.toLowerCase()}`, altAr: `${p.nameAr}، ${c.ar}`,
          colourEn: c.en, sortOrder: k,
        })),
    },
    variants: {
      create: p.colours.flatMap((c, ci) =>
        p.sizes.map((size, si) => ({
          colourEn: c.en, colourAr: c.ar, colourHex: c.hex, colourOrder: ci,
          size, sizeOrder: si,
          sku: `${p.skuPrefix}-${c.code}-${size}`,
          stockOnHand: p.stock[si],
        })),
      ),
    },
  };
}

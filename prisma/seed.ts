/**
 * Development seed: the sample catalogue (see products.ts), size charts, delivery fees and sample
 * orders. Safe to re-run: it wipes the tables it fills.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { products } from "./products";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const EGP = (n: number) => n * 100;
const DAY = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------- categories
const departments = [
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

// ---------------------------------------------------------------- governorates (27)
// [code, en, ar, fee EGP, delivery on]
const governorates: [string, string, string, number, boolean][] = [
  ["cairo", "Cairo", "القاهرة", 50, true],
  ["giza", "Giza", "الجيزة", 60, true],
  ["alexandria", "Alexandria", "الإسكندرية", 70, true],
  ["qalyubia", "Qalyubia", "القليوبية", 60, true],
  ["sharqia", "Sharqia", "الشرقية", 70, true],
  ["dakahlia", "Dakahlia", "الدقهلية", 70, true],
  ["gharbia", "Gharbia", "الغربية", 70, true],
  ["monufia", "Monufia", "المنوفية", 70, true],
  ["beheira", "Beheira", "البحيرة", 75, true],
  ["kafr-el-sheikh", "Kafr El Sheikh", "كفر الشيخ", 75, true],
  ["damietta", "Damietta", "دمياط", 75, true],
  ["port-said", "Port Said", "بورسعيد", 75, true],
  ["ismailia", "Ismailia", "الإسماعيلية", 75, true],
  ["suez", "Suez", "السويس", 75, true],
  ["faiyum", "Faiyum", "الفيوم", 80, true],
  ["beni-suef", "Beni Suef", "بني سويف", 80, true],
  ["minya", "Minya", "المنيا", 85, true],
  ["asyut", "Asyut", "أسيوط", 90, true],
  ["sohag", "Sohag", "سوهاج", 90, true],
  ["qena", "Qena", "قنا", 95, true],
  ["luxor", "Luxor", "الأقصر", 95, true],
  ["aswan", "Aswan", "أسوان", 100, false],
  ["red-sea", "Red Sea", "البحر الأحمر", 100, true],
  ["new-valley", "New Valley", "الوادي الجديد", 110, true],
  ["matrouh", "Matrouh", "مطروح", 100, true],
  ["north-sinai", "North Sinai", "شمال سيناء", 110, true],
  ["south-sinai", "South Sinai", "جنوب سيناء", 100, true],
];

// ---------------------------------------------------------------- sample sales (for "Best sellers")
// [product slug, units sold in the last 30 days]
const sampleSales: [string, number][] = [
  ["knit-cardigan", 14],
  ["kids-cotton-t-shirt", 11],
  ["mens-denim-jacket", 9],
  ["embroidered-maxi-dress", 7],
  ["tie-waist-linen-trousers", 4],
];

async function main() {
  await prisma.$transaction([
    prisma.cartItem.deleteMany(),
    prisma.cart.deleteMany(),
    prisma.sizeChart.deleteMany(),
    prisma.orderItem.deleteMany(),
    prisma.order.deleteMany(),
    prisma.productImage.deleteMany(),
    prisma.variant.deleteMany(),
    prisma.product.deleteMany(),
    prisma.category.deleteMany({ where: { parentId: { not: null } } }),
    prisma.category.deleteMany(),
    prisma.shippingZone.deleteMany(),
    prisma.storeSettings.deleteMany(),
  ]);

  await prisma.storeSettings.create({ data: { id: 1 } });

  await prisma.sizeChart.createMany({
    data: Object.entries(sizeCharts).map(([productType, c]) => ({
      productType,
      rows: { columns: c.columns, rows: c.rows.map(([size, ...values]) => ({ size, values })) },
    })),
  });

  await prisma.shippingZone.createMany({
    data: governorates.map(([code, en, ar, fee, on], i) => ({
      code, governorateEn: en, governorateAr: ar, fee: EGP(fee), isActive: on, sortOrder: i,
    })),
  });

  const categoryIds = new Map<string, number>();
  for (const [i, d] of departments.entries()) {
    const parent = await prisma.category.create({
      data: { slug: d.slug, nameAr: d.nameAr, nameEn: d.nameEn, imageUrl: d.imageUrl, sortOrder: i },
    });
    categoryIds.set(d.slug, parent.id);
    for (const [j, c] of d.children.entries()) {
      const child = await prisma.category.create({
        data: { ...c, parentId: parent.id, sortOrder: j },
      });
      categoryIds.set(`${d.slug}/${c.slug}`, child.id);
    }
  }

  const now = Date.now();
  const variantBySlug = new Map<string, { id: number; colourEn: string; colourAr: string; size: string; sku: string }>();
  for (const [i, p] of products.entries()) {
    const created = await prisma.product.create({
      data: {
        slug: p.slug,
        categoryId: categoryIds.get(p.category)!,
        nameAr: p.nameAr, nameEn: p.nameEn,
        descriptionAr: p.descriptionAr, descriptionEn: p.descriptionEn,
        materialCareAr: p.materialCareAr, materialCareEn: p.materialCareEn,
        price: EGP(p.price), compareAtPrice: p.compareAt ? EGP(p.compareAt) : null,
        productType: p.productType,
        isFinalSale: p.isFinalSale ?? false,
        status: "published",
        createdAt: new Date(now - i * DAY),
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
      },
      include: { variants: { orderBy: [{ colourOrder: "asc" }, { sizeOrder: "asc" }] } },
    });
    const v = created.variants.find((x) => x.stockOnHand > 0) ?? created.variants[0];
    variantBySlug.set(p.slug, v);
  }

  const giza = await prisma.shippingZone.findUniqueOrThrow({ where: { code: "giza" } });
  let number = 100001;
  for (const [slug, units] of sampleSales) {
    const p = products.find((x) => x.slug === slug)!;
    const v = variantBySlug.get(slug)!;
    const productId = (await prisma.product.findUniqueOrThrow({ where: { slug } })).id;
    // One delivered sample order per unit pair, spread over the last 20 days.
    for (let left = units, k = 0; left > 0; k++) {
      const qty = Math.min(2, left);
      left -= qty;
      const subtotal = EGP(p.price) * qty;
      const placedAt = new Date(now - (k + 1) * DAY);
      await prisma.order.create({
        data: {
          number: number++,
          contactName: "Sample customer", email: "sample@example.com", mobile: "01000000000",
          addressSnapshot: { sample: true }, governorateId: giza.id, language: "ar",
          subtotal, shippingFee: giza.fee, total: subtotal + giza.fee,
          paymentMethod: "cod", paymentStatus: "paid", status: "delivered", codCollected: true,
          placedAt, deliveredAt: new Date(placedAt.getTime() + 2 * DAY),
          items: {
            create: {
              variantId: v.id, productId,
              productNameAr: p.nameAr, productNameEn: p.nameEn,
              colourAr: v.colourAr, colourEn: v.colourEn, size: v.size, sku: v.sku,
              unitPrice: EGP(p.price), quantity: qty,
            },
          },
        },
      });
    }
  }
  // New orders continue after the sample ones.
  await prisma.$executeRaw`SELECT setval('order_number_seq', ${number - 1})`;

  console.log(`Seeded ${products.length} products, ${Object.keys(sizeCharts).length} size charts, ${governorates.length} governorates, ${number - 100001} sample orders.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

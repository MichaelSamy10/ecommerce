/**
 * Development seed: the sample catalogue (see products.ts), size charts, delivery fees and sample
 * orders. Safe to re-run: it wipes the tables it fills.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { departments, EGP, productData, sizeChartRows } from "./catalogue";
import { products } from "./products";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const DAY = 24 * 60 * 60 * 1000;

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

  await prisma.sizeChart.createMany({ data: sizeChartRows });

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
      data: productData(p, categoryIds.get(p.category)!, new Date(now - i * DAY)),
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

  console.log(`Seeded ${products.length} products, ${sizeChartRows.length} size charts, ${governorates.length} governorates, ${number - 100001} sample orders.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

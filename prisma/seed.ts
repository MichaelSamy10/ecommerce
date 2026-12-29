/**
 * Development seed: sample data from the design files (product names, prices and photos are
 * sample data, see handoff/CLAUDE.md). Safe to re-run: it wipes the tables it fills.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const EGP = (n: number) => n * 100;
const DAY = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------- categories
const departments = [
  {
    slug: "women", nameAr: "نساء", nameEn: "Women", imageUrl: "/images/products/linen-dress-beige.svg",
    children: [
      { slug: "dresses", nameAr: "فساتين", nameEn: "Dresses" },
      { slug: "tops", nameAr: "بلوزات وتريكو", nameEn: "Tops and knitwear" },
      { slug: "trousers", nameAr: "بناطيل", nameEn: "Trousers" },
    ],
  },
  {
    slug: "men", nameAr: "رجال", nameEn: "Men", imageUrl: "/images/products/men-shirt-blue.svg",
    children: [
      { slug: "shirts", nameAr: "قمصان", nameEn: "Shirts" },
      { slug: "jackets", nameAr: "جواكت", nameEn: "Jackets" },
    ],
  },
  {
    slug: "kids", nameAr: "أطفال", nameEn: "Kids", imageUrl: "/images/products/kids-tee-teal.svg",
    children: [{ slug: "t-shirts", nameAr: "تيشيرتات", nameEn: "T-shirts" }],
  },
];

// ---------------------------------------------------------------- products
type Colour = { en: string; ar: string; hex: string; code: string; image: string };
type SeedProduct = {
  slug: string;
  category: string; // "women/dresses"
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  materialCareEn: string;
  materialCareAr: string;
  price: number; // EGP
  compareAt?: number; // EGP
  productType: string;
  isFinalSale?: boolean;
  skuPrefix: string;
  colours: Colour[];
  sizes: string[];
  /** stock per size, applied to every colour; 0 = sold out */
  stock: number[];
};

const C = {
  beige: { en: "Beige", ar: "بيج", hex: "#D8C3A5", code: "BG" },
  olive: { en: "Olive", ar: "زيتي", hex: "#5B6B4A", code: "OL" },
  black: { en: "Black", ar: "أسود", hex: "#1C1B19", code: "BK" },
  white: { en: "White", ar: "أبيض", hex: "#F4F1EA", code: "WH" },
  blue: { en: "Blue", ar: "أزرق", hex: "#6F8FB5", code: "BL" },
  khaki: { en: "Khaki", ar: "كاكي", hex: "#B9A47A", code: "KH" },
  red: { en: "Red", ar: "أحمر", hex: "#A8443A", code: "RD" },
  rust: { en: "Rust", ar: "طوبي", hex: "#A65A3A", code: "RS" },
  yellow: { en: "Yellow", ar: "أصفر", hex: "#E3B94A", code: "YL" },
  teal: { en: "Teal", ar: "تركواز", hex: "#2F7F7A", code: "TL" },
  denim: { en: "Denim", ar: "جينز", hex: "#4C6A8F", code: "DN" },
  grey: { en: "Grey", ar: "رمادي", hex: "#9A9690", code: "GR" },
  pink: { en: "Pink", ar: "وردي", hex: "#E3A9B0", code: "PK" },
  stripe: { en: "Blue stripe", ar: "مقلم أزرق", hex: "#9DB1C8", code: "ST" },
} as const;
const img = (name: string) => `/images/products/${name}.svg`;
const DRESS_SIZES = ["XS", "S", "M", "L", "XL"];
const MEN_SIZES = ["S", "M", "L", "XL", "XXL"];
const KIDS_SIZES = ["4Y", "6Y", "8Y", "10Y"];

// Listed newest first (sets created_at, which drives "New in").
const products: SeedProduct[] = [
  {
    slug: "wide-sleeve-linen-dress", category: "women/dresses",
    nameEn: "Wide-sleeve linen dress", nameAr: "فستان كتان بأكمام واسعة",
    descriptionEn: "A light linen dress with a relaxed cut and wide sleeves, for going out or for work.",
    descriptionAr: "فستان من الكتان الخفيف بقصة واسعة وأكمام واسعة، مناسب للخروج والعمل.",
    materialCareEn: "100% linen · Hand wash cold · Iron on medium heat",
    materialCareAr: "100% كتان · غسيل يدوي بماء بارد · كي على حرارة متوسطة",
    price: 1250, compareAt: 1500, productType: "women-dresses", skuPrefix: "WD-LIN",
    colours: [
      { ...C.beige, image: img("linen-dress-beige") },
      { ...C.olive, image: img("linen-dress-olive") },
      { ...C.black, image: img("linen-dress-black") },
    ],
    sizes: DRESS_SIZES, stock: [0, 6, 12, 2, 4],
  },
  {
    slug: "mens-linen-shirt", category: "men/shirts",
    nameEn: "Men’s linen shirt", nameAr: "قميص كتان رجالي",
    descriptionEn: "A breathable linen shirt with a classic collar.",
    descriptionAr: "قميص كتان خفيف بياقة كلاسيكية.",
    materialCareEn: "100% linen · Machine wash cold", materialCareAr: "100% كتان · غسيل بالغسالة بماء بارد",
    price: 850, productType: "men-tops", skuPrefix: "MS-LIN",
    colours: [{ ...C.white, image: img("men-shirt-white") }, { ...C.blue, image: img("men-shirt-blue") }],
    sizes: MEN_SIZES, stock: [5, 10, 8, 6, 3],
  },
  {
    slug: "wide-cotton-trousers", category: "women/trousers",
    nameEn: "Wide cotton trousers", nameAr: "بنطلون واسع قطن",
    descriptionEn: "High-waisted wide-leg trousers in soft cotton.",
    descriptionAr: "بنطلون واسع بخصر عالي من القطن الناعم.",
    materialCareEn: "100% cotton · Machine wash 30°", materialCareAr: "100% قطن · غسيل بالغسالة 30°",
    price: 950, productType: "women-bottoms", skuPrefix: "WT-COT",
    colours: [{ ...C.khaki, image: img("trousers-khaki") }],
    sizes: DRESS_SIZES, stock: [3, 7, 9, 5, 2],
  },
  {
    slug: "belted-midi-dress", category: "women/dresses",
    nameEn: "Belted midi dress", nameAr: "فستان ميدي بحزام",
    descriptionEn: "A midi dress with a matching belt.", descriptionAr: "فستان ميدي بحزام من نفس القماش.",
    materialCareEn: "Viscose blend · Hand wash cold", materialCareAr: "خليط فسكوز · غسيل يدوي بماء بارد",
    price: 1150, productType: "women-dresses", skuPrefix: "WD-BLT",
    colours: [{ ...C.red, image: img("belted-dress-red") }],
    sizes: DRESS_SIZES, stock: [2, 5, 6, 4, 1],
  },
  {
    slug: "pleated-chiffon-dress", category: "women/dresses",
    nameEn: "Pleated chiffon dress", nameAr: "فستان شيفون بكسرات",
    descriptionEn: "A flowing pleated chiffon dress.", descriptionAr: "فستان شيفون بكسرات ناعمة.",
    materialCareEn: "100% polyester · Hand wash cold", materialCareAr: "100% بوليستر · غسيل يدوي بماء بارد",
    price: 1350, productType: "women-dresses", skuPrefix: "WD-PLT",
    colours: [{ ...C.pink, image: img("pleated-dress-pink") }],
    sizes: DRESS_SIZES, stock: [4, 4, 4, 4, 4],
  },
  {
    slug: "striped-shirt-dress", category: "women/dresses",
    nameEn: "Striped shirt dress", nameAr: "فستان قميص مخطط",
    descriptionEn: "A cotton shirt dress in a fine stripe.", descriptionAr: "فستان قميص قطن بخطوط رفيعة.",
    materialCareEn: "100% cotton · Machine wash 30°", materialCareAr: "100% قطن · غسيل بالغسالة 30°",
    price: 850, compareAt: 1050, productType: "women-dresses", skuPrefix: "WD-STR",
    colours: [{ ...C.stripe, image: img("striped-shirt") }],
    sizes: DRESS_SIZES, stock: [2, 3, 5, 3, 0],
  },
  {
    slug: "long-knit-dress", category: "women/dresses",
    nameEn: "Long knit dress", nameAr: "فستان تريكو طويل",
    descriptionEn: "A ribbed knit maxi dress.", descriptionAr: "فستان تريكو مضلع طويل.",
    materialCareEn: "Cotton blend · Hand wash cold, dry flat", materialCareAr: "خليط قطن · غسيل يدوي وتجفيف على سطح مستوٍ",
    price: 1400, productType: "women-dresses", skuPrefix: "WD-KNT",
    colours: [{ ...C.grey, image: img("ribbed-dress-grey") }],
    sizes: DRESS_SIZES, stock: [0, 0, 0, 0, 0],
  },
  {
    slug: "printed-cotton-dress", category: "women/dresses",
    nameEn: "Printed cotton dress", nameAr: "فستان قطن مطبوع",
    descriptionEn: "A polka-dot cotton dress for every day.", descriptionAr: "فستان قطن منقط لكل يوم.",
    materialCareEn: "100% cotton · Machine wash 30°", materialCareAr: "100% قطن · غسيل بالغسالة 30°",
    price: 990, productType: "women-dresses", skuPrefix: "WD-PRT",
    colours: [{ ...C.teal, image: img("polka-dress-teal") }],
    sizes: DRESS_SIZES, stock: [3, 6, 8, 6, 3],
  },
  {
    slug: "mens-denim-jacket", category: "men/jackets",
    nameEn: "Men’s denim jacket", nameAr: "جاكيت جينز رجالي",
    descriptionEn: "A classic denim jacket with button front.", descriptionAr: "جاكيت جينز كلاسيكي بأزرار.",
    materialCareEn: "100% cotton denim · Machine wash cold inside out", materialCareAr: "100% قطن جينز · غسيل بماء بارد على الوجه الداخلي",
    price: 1450, productType: "men-outerwear", skuPrefix: "MJ-DNM",
    colours: [{ ...C.denim, image: img("denim-jacket") }],
    sizes: MEN_SIZES, stock: [2, 6, 7, 5, 2],
  },
  {
    slug: "knit-cardigan", category: "women/tops", isFinalSale: true,
    nameEn: "Knit cardigan", nameAr: "كارديجان تريكو",
    descriptionEn: "A soft knit cardigan with buttons.", descriptionAr: "كارديجان تريكو ناعم بأزرار.",
    materialCareEn: "Acrylic blend · Hand wash cold", materialCareAr: "خليط أكريليك · غسيل يدوي بماء بارد",
    price: 1100, compareAt: 1400, productType: "women-tops", skuPrefix: "WK-CRD",
    colours: [{ ...C.rust, image: img("rust-shirt-dress") }],
    sizes: DRESS_SIZES, stock: [3, 5, 5, 4, 2],
  },
  {
    slug: "kids-cotton-t-shirt", category: "kids/t-shirts",
    nameEn: "Kids’ cotton T-shirt", nameAr: "تيشيرت أطفال قطن",
    descriptionEn: "A soft cotton T-shirt for play.", descriptionAr: "تيشيرت قطن ناعم للعب.",
    materialCareEn: "100% cotton · Machine wash 40°", materialCareAr: "100% قطن · غسيل بالغسالة 40°",
    price: 350, productType: "kids-tops", skuPrefix: "KT-COT",
    colours: [{ ...C.yellow, image: img("kids-tee-yellow") }, { ...C.teal, image: img("kids-tee-teal") }],
    sizes: KIDS_SIZES, stock: [8, 10, 10, 6],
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
  ["printed-cotton-dress", 7],
  ["wide-sleeve-linen-dress", 4],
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
        publishedAt: new Date(),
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
          create: p.colours.map((c, k) => ({
            url: c.image, altEn: `${p.nameEn}, ${c.en.toLowerCase()}`, altAr: `${p.nameAr}، ${c.ar}`,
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

/**
 * Adds the catalogue (prisma/products.ts) to a database that is already in use, such as the online
 * one: npm run catalogue:add
 *
 * Unlike the seed it deletes nothing: orders, customers, carts and settings stay. The drawn sample
 * products (every photo an .svg) become drafts, so they can be published again from the admin
 * panel. Products already added are skipped, so running it twice is safe. It all happens or none.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { departments, productData, sizeChartRows } from "../prisma/catalogue";
import { products } from "../prisma/products";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  const result = await prisma.$transaction(
    async (tx) => {
      const drawn = await tx.product.findMany({
        where: { images: { some: {}, every: { url: { startsWith: "/images/products/", endsWith: ".svg" } } } },
        select: { id: true, slug: true },
      });
      const wanted = new Set(products.map((p) => p.slug));
      for (const p of drawn) {
        // A new product may need the address; the old one keeps its orders under another.
        await tx.product.update({ where: { id: p.id }, data: { status: "draft", slug: wanted.has(p.slug) ? `${p.slug}-old-${p.id}` : p.slug } });
      }

      await tx.sizeChart.createMany({ data: sizeChartRows, skipDuplicates: true });

      const categoryIds = new Map<string, number>();
      for (const [i, d] of departments.entries()) {
        const found = await tx.category.findFirst({ where: { slug: d.slug, parentId: null } });
        const top = { nameAr: d.nameAr, nameEn: d.nameEn, imageUrl: d.imageUrl, sortOrder: i };
        const parent = found
          ? await tx.category.update({ where: { id: found.id }, data: top })
          : await tx.category.create({ data: { slug: d.slug, ...top } });
        for (const [j, c] of d.children.entries()) {
          const child = await tx.category.upsert({
            where: { parentId_slug: { parentId: parent.id, slug: c.slug } },
            create: { ...c, parentId: parent.id, sortOrder: j },
            update: { ...c, sortOrder: j },
          });
          categoryIds.set(`${d.slug}/${c.slug}`, child.id);
        }
      }

      const existing = new Set((await tx.product.findMany({ select: { slug: true } })).map((p) => p.slug));
      const missing = products.filter((p) => !existing.has(p.slug));
      const now = Date.now();
      for (const [i, p] of missing.entries()) {
        await tx.product.create({ data: productData(p, categoryIds.get(p.category)!, new Date(now - i * 60_000)) });
      }
      return { added: missing.length, hidden: drawn.length };
    },
    { maxWait: 20_000, timeout: 300_000 },
  );
  console.log(`Added ${result.added} products; ${result.hidden} drawn sample products are now drafts.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

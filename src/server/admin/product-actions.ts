"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { checkProduct, slugify, variantKey, type ProductErrors, type ProductInput } from "@/lib/product-form";
import { db } from "../db";
import { readPhoto } from "../photos";
import { asAdmin, type AdminResult } from "./auth";
import { getProductForEdit } from "./products";

const MEDIA_URL = /^\/api\/media\/([0-9a-f-]{36})$/;
const id = z.number().int().positive();

/** Saves one product photo (S-29), made smaller by the browser first. Returns its address. */
export async function uploadProductPhoto(form: FormData): Promise<AdminResult<{ url: string }>> {
  return asAdmin(async () => {
    const file = form.get("photo");
    const photo = file instanceof File ? await readPhoto(file) : null;
    if (!photo) return { ok: false, error: "photo" };
    const { id } = await db.media.create({ data: photo, select: { id: true } });
    // Photos uploaded or replaced over a day ago that no product uses any more.
    await db.$executeRaw`
      DELETE FROM media m WHERE return_id IS NULL AND created_at < (now() AT TIME ZONE 'utc') - interval '1 day'
        AND NOT EXISTS (SELECT 1 FROM product_images i WHERE i.url = '/api/media/' || m.id)`;
    return { ok: true, url: `/api/media/${id}` };
  });
}

const text = z.string().max(5000);
const inputSchema: z.ZodType<ProductInput> = z.object({
  nameEn: text, nameAr: text, descriptionEn: text, descriptionAr: text, materialCareEn: text, materialCareAr: text,
  categoryId: id.nullable(),
  productType: z.string().max(60).nullable(),
  price: z.string().max(20),
  compareAt: z.string().max(20),
  isFinalSale: z.boolean(),
  photos: z.array(z.object({ url: z.string().max(200), colour: z.string().max(80).nullable() })).max(50),
  colours: z.array(z.object({ key: z.string().max(80), nameEn: z.string().max(60), nameAr: z.string().max(60), hex: z.string().max(7) })).max(30),
  sizes: z.array(z.string().trim().min(1).max(12)).max(30),
  variants: z.array(z.object({ id: id.nullable(), colour: z.string().max(80), size: z.string().max(12), sku: z.string().max(100), stock: z.string().max(20), stockBefore: z.number().int().nullable() })).max(900),
});

/** Stops the transaction and tells the editor what is wrong. */
class Problem extends Error {
  constructor(readonly errors: ProductErrors) {
    super("invalid product");
  }
}

type Save = { id: number | null; /** the product as it was when the editor opened */ version: string | null; publish: boolean };

/**
 * Creates or changes a product (S-29, FR-028). Variants keep their identity, so carts and past
 * orders still point to them. Prices of placed orders are copies and don't change.
 */
export async function saveProduct(target: Save, input: ProductInput): Promise<AdminResult<{ id: number }>> {
  return asAdmin(async () => {
    const { id: productId, version, publish } = z.object({ id: id.nullable(), version: z.string().nullable(), publish: z.boolean() }).parse(target);
    const checked = checkProduct(inputSchema.parse(input), publish);
    if (!checked.ok) return { ok: false, error: "invalid", errors: checked.errors };
    const v = checked.value;

    try {
      const saved = await db.$transaction(
        async (tx) => {
          if (productId) await tx.$queryRaw`SELECT id FROM products WHERE id = ${productId} FOR UPDATE`;
          const before = productId ? await tx.product.findUnique({ where: { id: productId }, include: { images: true } }) : null;
          if (productId && !before) throw new Problem({ "": "gone" });
          if (before && before.updatedAt.toISOString() !== version) throw new Problem({ "": "changed" });

          const [category, chart] = await Promise.all([
            tx.category.findUnique({ where: { id: v.categoryId! }, select: { id: true } }),
            v.productType ? tx.sizeChart.findUnique({ where: { productType: v.productType }, select: { id: true } }) : null,
          ]);
          if (!category) throw new Problem({ category: "required" });
          const own = new Set(before?.images.map((i) => i.url));
          const uploaded = v.photos.flatMap((p) => (own.has(p.url) ? [] : [MEDIA_URL.exec(p.url)?.[1] ?? ""]));
          if (uploaded.length !== (await tx.media.count({ where: { id: { in: uploaded }, returnId: null } }))) throw new Problem({ photos: "photo" });

          // The address in the shop is fixed once shoppers can have seen it.
          const slug = before?.publishedAt ? before.slug : await freeSlug(tx, slugify(v.nameEn), productId);
          const first = publish && !before?.publishedAt ? new Date() : null;
          const data = {
            slug, categoryId: category.id,
            nameEn: v.nameEn, nameAr: v.nameAr, descriptionEn: v.descriptionEn, descriptionAr: v.descriptionAr, materialCareEn: v.materialCareEn, materialCareAr: v.materialCareAr,
            price: v.price, compareAtPrice: v.compareAt, productType: chart ? v.productType : null, isFinalSale: v.isFinalSale,
            status: publish ? ("published" as const) : ("draft" as const),
            // "New in" goes by the day it reached the store, not the day the draft was started.
            ...(first && { publishedAt: first, createdAt: first }),
          };
          const product = before ? await tx.product.update({ where: { id: before.id }, data }) : await tx.product.create({ data });
          await saveVariants(tx, product.id, v);

          await tx.productImage.deleteMany({ where: { productId: product.id } });
          await tx.productImage.createMany({
            data: v.photos.map((p, sortOrder) => {
              const c = v.colours.find((x) => x.key === p.colour);
              const alt = (name: string, colour?: string) => [name, colour].filter(Boolean).join(" · ");
              return { productId: product.id, url: p.url, sortOrder, colourEn: c?.nameEn ?? null, altEn: alt(v.nameEn || v.nameAr, c?.nameEn), altAr: alt(v.nameAr || v.nameEn, c?.nameAr) };
            }),
          });
          return product.id;
        },
        { timeout: 20_000 },
      );
      updateTag("products");
      return { ok: true, id: saved };
    } catch (e) {
      if (e instanceof Problem) return e.errors[""] ? { ok: false, error: e.errors[""] } : { ok: false, error: "invalid", errors: e.errors };
      // Another product took the SKU or the address a moment ago.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { ok: false, error: "again" };
      throw e;
    }
  });
}

async function freeSlug(tx: Prisma.TransactionClient, wanted: string, productId: number | null): Promise<string> {
  const base = wanted || "product";
  const taken = new Set((await tx.product.findMany({ where: { slug: { startsWith: base }, ...(productId && { id: { not: productId } }) }, select: { slug: true } })).map((p) => p.slug));
  for (let n = 1; ; n++) {
    const slug = n === 1 && wanted ? base : `${base}-${n}`;
    if (!taken.has(slug)) return slug;
  }
}

async function saveVariants(tx: Prisma.TransactionClient, productId: number, v: Extract<ReturnType<typeof checkProduct>, { ok: true }>["value"]) {
  await tx.$queryRaw`SELECT id FROM variants WHERE product_id = ${productId} ORDER BY id FOR UPDATE`;
  const existing = new Map((await tx.variant.findMany({ where: { productId } })).map((x) => [x.id, x]));
  const errors: ProductErrors = {};

  const used = await tx.variant.findMany({ where: { sku: { in: v.variants.map((x) => x.sku) }, productId: { not: productId } }, select: { sku: true } });
  for (const x of v.variants) {
    if (used.some((u) => u.sku === x.sku)) errors[`sku:${variantKey(x)}`] = "skuUsed";
    const now = x.id ? existing.get(x.id) : undefined;
    if (x.id && !now) throw new Problem({ "": "changed" });
    // An order shipped, or was counted elsewhere, while the editor was open.
    if (now && x.stock !== x.stockBefore && now.stockOnHand !== x.stockBefore) errors[`stock:${variantKey(x)}`] = "stockChanged";
  }
  const kept = new Set(v.variants.flatMap((x) => (x.id ? [x.id] : [])));
  const removed = [...existing.values()].filter((x) => !kept.has(x.id));
  if (removed.some((x) => x.stockReserved > 0)) errors.sizes = "reserved";
  if (Object.keys(errors).length > 0) throw new Problem(errors);

  await tx.variant.deleteMany({ where: { id: { in: removed.map((x) => x.id) } } });
  // Names and SKUs can swap places between rows: cleared first, so none is there twice on the way.
  await tx.$executeRaw`UPDATE variants SET colour_en = '~' || id, sku = '~' || id WHERE product_id = ${productId}`;
  for (const x of v.variants) {
    const c = v.colours.findIndex((y) => y.key === x.colour);
    const { nameEn: colourEn, nameAr: colourAr, hex: colourHex } = v.colours[c];
    const data = { colourEn, colourAr, colourHex, colourOrder: c, size: x.size, sizeOrder: v.sizes.indexOf(x.size), sku: x.sku };
    if (x.id) await tx.variant.update({ where: { id: x.id }, data: { ...data, ...(x.stock !== x.stockBefore && { stockOnHand: x.stock }) } });
    else await tx.variant.create({ data: { ...data, productId, stockOnHand: x.stock } });
  }
}

/** Puts a product on the store or takes it off, from the list (S-28). Past orders keep it. */
export async function setPublished(productId: number, publish: boolean): Promise<AdminResult> {
  return asAdmin(async () => {
    const product = await getProductForEdit(id.parse(productId));
    if (!product) return { ok: false, error: "gone" };
    if (publish && !checkProduct(product.input, true).ok) return { ok: false, error: "unfinished" };
    const row = await db.product.findUniqueOrThrow({ where: { id: productId }, select: { publishedAt: true } });
    const first = publish && !row.publishedAt ? new Date() : null;
    await db.product.update({ where: { id: productId }, data: { status: publish ? "published" : "draft", ...(first && { publishedAt: first, createdAt: first }) } });
    updateTag("products");
    return { ok: true };
  });
}

/** Deletes a draft (S-29). A published product is unpublished first. Past orders keep their copy. */
export async function deleteDraft(productId: number): Promise<AdminResult> {
  return asAdmin(async () => {
    const error = await db.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id: id.parse(productId) }, include: { variants: true } });
      if (!product) return "gone";
      if (product.status !== "draft") return "published";
      if (product.variants.some((v) => v.stockReserved > 0)) return "reserved";
      await tx.product.delete({ where: { id: product.id } });
      return null;
    });
    if (error) return { ok: false, error };
    updateTag("products");
    return { ok: true };
  });
}

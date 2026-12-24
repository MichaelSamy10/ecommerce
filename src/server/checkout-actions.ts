"use server";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { updateTag } from "next/cache";
import { after } from "next/server";
import { hasLocale } from "next-intl";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { checkDelivery, DELIVERY_FIELDS, type FieldErrors } from "@/lib/checkout";
import { routes } from "@/lib/routes";
import { availableUnits } from "@/lib/stock";
import { CART_COOKIE, readCartToken } from "./cart";
import { codAllowed, getPaymentSettings, readDelivery } from "./checkout";
import { db } from "./db";
import { sendOrderEmails } from "./order-emails";

// ---------------------------------------------------------------- step 1: delivery details (S-08)

export type DeliveryState = { errors: FieldErrors; values: Record<string, string> } | null;

/** Checks the delivery form on the server and keeps it with the cart, then opens Payment and review. */
export async function saveDelivery(_prev: DeliveryState, form: FormData): Promise<DeliveryState> {
  const values = Object.fromEntries(DELIVERY_FIELDS.map((f) => [f, String(form.get(f) ?? "")]));
  const locale = String(form.get("locale"));
  const checked = checkDelivery(values);
  if (!checked.ok) return { errors: checked.errors, values };

  const zone = await db.shippingZone.findUnique({ where: { code: checked.value.governorate } });
  if (!zone) return { errors: { governorate: "required" }, values };
  if (!zone.isActive) return { errors: { governorate: "noDelivery" }, values };

  const token = await readCartToken();
  const cart = token ? await db.cart.findUnique({ where: { guestToken: token }, select: { id: true } }) : null;
  if (!cart) redirect({ href: routes.cart, locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale });

  await db.cart.update({ where: { id: cart.id }, data: { delivery: checked.value } });
  redirect({ href: routes.checkoutReview, locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale });
}

// ---------------------------------------------------------------- step 2: place the order (S-09)

export type PlaceOrderResult =
  /** the order exists (just made, or made by an earlier tap with the same key): open its page */
  | { status: "placed"; href: string }
  /** an item sold out or has fewer left: back to the cart, where the line is flagged */
  | { status: "stock" }
  /** prices or the fee changed since the page was shown: show the new total */
  | { status: "changed" }
  /** the delivery details are missing, or delivery to that governorate was turned off */
  | { status: "delivery" }
  /** COD was turned off, or the total is above the limit */
  | { status: "payment" }
  | { status: "empty" };

const placeInput = z.object({
  /** made once per review page, so a double tap or a resent request makes one order (FR-016) */
  checkoutKey: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/),
  payment: z.enum(["cod"]),
  /** the total the shopper saw */
  expectedTotal: z.number().int().nonnegative(),
  locale: z.enum(routing.locales),
});

class Stop extends Error {
  constructor(readonly result: PlaceOrderResult) {
    super(result.status);
  }
}

/**
 * Creates the order, reserves its stock and empties the cart in one transaction (FR-016). Stock
 * rows are locked first, so two shoppers can't both take the last unit. Then the button opens the
 * confirmation page; the emails go out after the response, so a failed email never affects the order.
 */
export async function placeOrder(input: z.input<typeof placeInput>): Promise<PlaceOrderResult> {
  const parsed = placeInput.safeParse(input);
  if (!parsed.success) throw new Error("Invalid order request");
  const { checkoutKey, payment, expectedTotal, locale } = parsed.data;

  const done = await db.order.findUnique({ where: { checkoutKey }, select: { accessToken: true } });
  if (done?.accessToken) return placed(done.accessToken);

  const token = await readCartToken();
  if (!token) return { status: "empty" };
  const delivery = await readDelivery(token);
  if (!delivery) return { status: "delivery" };
  const zone = await db.shippingZone.findUnique({ where: { code: delivery.governorate } });
  if (!zone?.isActive) return { status: "delivery" };
  const settings = await getPaymentSettings();

  let order: { id: number; accessToken: string };
  try {
    order = await db.$transaction(async (tx) => {
      const cart = await tx.cart.findUnique({ where: { guestToken: token }, include: { items: true } });
      if (!cart || cart.items.length === 0) throw new Stop({ status: "empty" });

      const ids = cart.items.map((i) => i.variantId);
      await tx.$queryRaw`SELECT id FROM variants WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`;
      const variants = await tx.variant.findMany({
        where: { id: { in: ids } },
        include: { product: { include: { category: { include: { parent: true } } } } },
      });
      const byId = new Map(variants.map((v) => [v.id, v]));

      const lines = cart.items.map((item) => {
        const v = byId.get(item.variantId);
        const p = v?.product;
        const dept = p?.category.parent ?? p?.category;
        const onSale = p?.status === "published" && p.category.isActive && dept?.isActive;
        if (!v || !p || !onSale || availableUnits(v) < item.quantity) throw new Stop({ status: "stock" });
        return { item, v, p };
      });

      const subtotal = lines.reduce((n, l) => n + l.p.price * l.item.quantity, 0);
      const total = subtotal + zone.fee;
      if (total !== expectedTotal) throw new Stop({ status: "changed" });
      if (payment === "cod" && !codAllowed(settings, total)) throw new Stop({ status: "payment" });

      const accessToken = randomBytes(24).toString("base64url");
      const created = await tx.order.create({
        data: {
          accessToken,
          checkoutKey,
          contactName: delivery.name,
          email: delivery.email,
          mobile: delivery.mobile,
          addressSnapshot: {
            name: delivery.name,
            mobile: delivery.mobile,
            governorate: { ar: zone.governorateAr, en: zone.governorateEn },
            city: delivery.city,
            street: delivery.street,
            building: delivery.building,
            floor: delivery.floor,
            apartment: delivery.apartment,
            notes: delivery.notes,
          },
          governorateId: zone.id,
          language: locale,
          subtotal,
          shippingFee: zone.fee,
          total,
          paymentMethod: payment,
          paymentStatus: "pending", // COD is paid when the courier collects it
          status: "placed",
          placedAt: new Date(),
          items: {
            create: lines.map(({ item, v, p }) => ({
              variantId: v.id,
              productId: p.id,
              productNameAr: p.nameAr,
              productNameEn: p.nameEn,
              colourAr: v.colourAr,
              colourEn: v.colourEn,
              size: v.size,
              sku: v.sku,
              unitPrice: p.price,
              quantity: item.quantity,
            })),
          },
          events: { create: { toStatus: "placed", actor: "customer" } },
        },
        select: { id: true },
      });

      for (const { item, v } of lines) {
        await tx.variant.update({ where: { id: v.id }, data: { stockReserved: { increment: item.quantity } } });
      }
      await tx.cart.delete({ where: { id: cart.id } });
      return { id: created.id, accessToken };
    });
  } catch (e) {
    if (e instanceof Stop) return e.result;
    // The same key placed an order a moment ago (a second tap that raced the first).
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const first = await db.order.findUnique({ where: { checkoutKey }, select: { accessToken: true } });
      if (first?.accessToken) return placed(first.accessToken);
    }
    throw e;
  }

  (await cookies()).delete(CART_COOKIE);
  // Stock changed: product pages and listings show the new numbers.
  updateTag("products");
  after(() => sendOrderEmails(order.id));
  return placed(order.accessToken);
}

// The button opens the page itself: a redirect from the action would reach it as an error.
function placed(accessToken: string): PlaceOrderResult {
  return { status: "placed", href: routes.orderConfirmation(accessToken) };
}

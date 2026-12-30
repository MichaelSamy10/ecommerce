"use server";

import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { updateTag } from "next/cache";
import { after } from "next/server";
import { hasLocale } from "next-intl";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { checkDelivery, DELIVERY_FIELDS, type FieldErrors } from "@/lib/checkout";
import { routes } from "@/lib/routes";
import { siteUrl } from "@/lib/seo";
import { availableUnits } from "@/lib/stock";
import { CART_COOKIE, readCartToken } from "./cart";
import { codAllowed, getPaymentSettings, readDelivery } from "./checkout";
import { db } from "./db";
import { sendOrderEmails } from "./order-emails";
import { abandonPayment, cancelWaitingForCart, expireStalePayments, PAYMENT_HOLD_MINUTES, waitingPayment } from "./payments";
import { cardConfigured, createIntention } from "./paymob";
import { getCurrentUser } from "./session";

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
  /** card: the order is held as Payment pending; go to the gateway's payment page (S-10) */
  | { status: "pay"; href: string }
  /** card: the payment page couldn't be opened; nothing was charged and the cart is kept */
  | { status: "gateway" }
  /** card: this attempt already failed (the shopper came back with Back): start a new one */
  | { status: "failed" }
  /** an item sold out or has fewer left: back to the cart, where the line is flagged */
  | { status: "stock" }
  /** prices or the fee changed since the page was shown: show the new total */
  | { status: "changed" }
  /** the delivery details are missing, or delivery to that governorate was turned off */
  | { status: "delivery" }
  /** the chosen method is off: COD turned off or above the limit, or card turned off */
  | { status: "payment" }
  | { status: "empty" };

const placeInput = z.object({
  /** made once per review page, so a double tap or a resent request makes one order (FR-016) */
  checkoutKey: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/),
  payment: z.enum(["cod", "card"]),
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
 * Creates the order and reserves its stock in one transaction (FR-016). Stock rows are locked first,
 * so two shoppers can't both take the last unit.
 * - Cash on delivery: the order is Placed and the cart emptied; the button opens the confirmation
 *   page, and the emails go out after the response, so a failed email never affects the order.
 * - Card (J-07): the order is held as Payment pending for 15 minutes and the cart is kept; the
 *   button opens the gateway's payment page. The gateway's answer finishes it (see payments.ts).
 */
export async function placeOrder(input: z.input<typeof placeInput>): Promise<PlaceOrderResult> {
  const parsed = placeInput.safeParse(input);
  if (!parsed.success) throw new Error("Invalid order request");
  const { checkoutKey, payment, expectedTotal, locale } = parsed.data;

  const done = await db.order.findUnique({
    where: { checkoutKey },
    select: { accessToken: true, status: true, paymentMethod: true, payments: { select: { checkoutUrl: true }, orderBy: { id: "desc" }, take: 1 } },
  });
  if (done?.accessToken) return existing(done);

  const token = await readCartToken();
  if (!token) return { status: "empty" };
  const delivery = await readDelivery(token);
  if (!delivery) return { status: "delivery" };
  const zone = await db.shippingZone.findUnique({ where: { code: delivery.governorate } });
  if (!zone?.isActive) return { status: "delivery" };

  // Back from the payment page, same cart, same total, same address: reopen that payment.
  if (payment === "card") {
    const waiting = await waitingPayment(token);
    if (waiting && waiting.order.total === expectedTotal && sameDelivery(waiting.order, delivery, zone.id)) {
      return { status: "pay", href: waiting.checkoutUrl };
    }
  }
  // Free the units of card orders that were never paid, including one this cart left behind.
  await expireStalePayments();
  await cancelWaitingForCart(token);
  const settings = await getPaymentSettings();
  const card = payment === "card";
  const user = await getCurrentUser();
  if (card && !(settings.cardEnabled && cardConfigured())) return { status: "payment" };

  let order: { id: number; number: number; accessToken: string; reference: string | null };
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
          userId: user?.id, // a customer's order goes on their account (J-08)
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
          paymentStatus: "pending", // COD is paid when the courier collects it; card when the gateway confirms
          status: card ? "payment_pending" : "placed",
          placedAt: card ? null : new Date(),
          paymentExpiresAt: card ? new Date(Date.now() + PAYMENT_HOLD_MINUTES * 60_000) : null,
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
              isFinalSale: p.isFinalSale,
            })),
          },
          events: { create: { toStatus: card ? "payment_pending" : "placed", actor: "customer" } },
        },
        select: { id: true, number: true },
      });

      for (const { item, v } of lines) {
        await tx.variant.update({ where: { id: v.id }, data: { stockReserved: { increment: item.quantity } } });
      }
      if (!card) {
        await tx.cart.delete({ where: { id: cart.id } });
        return { ...created, accessToken, reference: null };
      }
      // Our reference for this payment: the order number plus a random part, unique per attempt.
      const reference = `DW-${created.number}-${randomBytes(6).toString("base64url")}`;
      await tx.payment.create({ data: { orderId: created.id, amount: total, reference, cartToken: token } });
      return { ...created, accessToken, reference };
    });
  } catch (e) {
    if (e instanceof Stop) return e.result;
    // The same key placed an order a moment ago (a second tap that raced the first).
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const first = await db.order.findUnique({
        where: { checkoutKey },
        select: { accessToken: true, status: true, paymentMethod: true, payments: { select: { checkoutUrl: true }, orderBy: { id: "desc" }, take: 1 } },
      });
      if (first?.accessToken) return existing(first);
    }
    throw e;
  }

  // Stock changed: product pages and listings show the new numbers.
  updateTag("products");
  if (order.reference) return startCardPayment(order as typeof order & { reference: string }, delivery, zone);

  (await cookies()).delete(CART_COOKIE);
  after(() => sendOrderEmails(order.id));
  return placed(order.accessToken);
}

/** Opens a Paymob payment for a card order just made. If that fails, the order is cancelled again. */
async function startCardPayment(
  order: { id: number; number: number; reference: string },
  delivery: NonNullable<Awaited<ReturnType<typeof readDelivery>>>,
  zone: { governorateEn: string; fee: number },
): Promise<PlaceOrderResult> {
  const full = await db.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: true } });
  const origin = await requestOrigin();
  try {
    const intention = await createIntention({
      amount: full.total,
      reference: order.reference,
      items: [
        ...full.items.map((i) => ({ name: `${i.productNameEn} ${i.size}`, amount: i.unitPrice, quantity: i.quantity })),
        ...(zone.fee > 0 ? [{ name: "Delivery", amount: zone.fee, quantity: 1 }] : []),
      ],
      billing: { ...delivery, governorate: zone.governorateEn },
      notificationUrl: `${origin}/api/payments/paymob`,
      redirectionUrl: `${origin}/api/payments/paymob/return`,
    });
    await db.payment.update({
      where: { reference: order.reference },
      data: { intentionId: intention.intentionId, gatewayOrderId: intention.gatewayOrderId, checkoutUrl: intention.checkoutUrl },
    });
    return { status: "pay", href: intention.checkoutUrl };
  } catch (e) {
    console.error(`[payments] could not open the payment page for order ${order.number}`, e);
    await abandonPayment(order.id);
    updateTag("products");
    return { status: "gateway" };
  }
}

/**
 * This site's address, for the gateway's return link and notification. The live site uses its fixed
 * address; elsewhere (your PC, tests) the address the shopper reached it on, whatever the port.
 */
async function requestOrigin(): Promise<string> {
  if (process.env.VERCEL_ENV === "production") return siteUrl.origin;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Whether an order was made with these delivery details (the shopper may have edited them since). */
function sameDelivery(
  order: { contactName: string; email: string; mobile: string; governorateId: number; addressSnapshot: unknown },
  d: NonNullable<Awaited<ReturnType<typeof readDelivery>>>,
  zoneId: number,
): boolean {
  const a = order.addressSnapshot as Record<string, unknown>;
  const fields = ["city", "street", "building", "floor", "apartment", "notes"] as const;
  return (
    order.contactName === d.name &&
    order.email === d.email &&
    order.mobile === d.mobile &&
    order.governorateId === zoneId &&
    fields.every((f) => (a[f] ?? "") === (d[f] ?? ""))
  );
}

/** An order this checkout already made, from a resent request or a tap after coming Back. */
function existing(o: {
  accessToken: string | null;
  status: string;
  paymentMethod: string;
  payments: { checkoutUrl: string | null }[];
}): PlaceOrderResult {
  if (o.paymentMethod === "card" && o.status === "payment_pending") {
    const href = o.payments[0]?.checkoutUrl;
    return href ? { status: "pay", href } : { status: "failed" };
  }
  if (o.paymentMethod === "card" && o.status === "cancelled") return { status: "failed" };
  return placed(o.accessToken ?? "");
}

// The button opens the page itself: a redirect from the action would reach it as an error.
function placed(accessToken: string): PlaceOrderResult {
  return { status: "placed", href: routes.orderConfirmation(accessToken) };
}

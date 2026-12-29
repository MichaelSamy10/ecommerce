import "server-only";
import { createTranslator } from "next-intl";
import { renderEmail } from "@/emails/_parts/render";
import OrderConfirmation from "@/emails/order-confirmation";
import StoreOrderAlert from "@/emails/store-order-alert";
import type { Locale } from "@/i18n/routing";
import { emailImageUrl } from "@/lib/email-images";
import { formatAmount } from "@/lib/money";
import { routes } from "@/lib/routes";
import { siteUrl } from "@/lib/seo";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import { db } from "./db";
import { sendEmail } from "./email";
import { orderAddressLines, type AddressSnapshot } from "./orders";

const messages = { ar, en } as const;

/**
 * Order confirmation to the shopper, in the language they ordered in, and a new-order alert to the
 * store (FR-025, S-25). The emails are the React Email templates in src/emails. Called after the
 * order is saved; never throws.
 */
export async function sendOrderEmails(orderId: number): Promise<void> {
  try {
    const order = await db.order.findUnique({ where: { id: orderId }, include: { items: { orderBy: { id: "asc" } } } });
    const settings = await db.storeSettings.findUnique({ where: { id: 1 } });
    if (!order) return;

    const locale = order.language as Locale;
    const address = order.addressSnapshot as AddressSnapshot;

    // Each item's photo in its colour, as in the cart.
    const productIds = order.items.flatMap((i) => (i.productId ? [i.productId] : []));
    const images = await db.productImage.findMany({ where: { productId: { in: productIds } }, orderBy: { sortOrder: "asc" } });
    const imageFor = (productId: number | null, colourEn: string) => {
      const forProduct = images.filter((img) => img.productId === productId);
      const img = forProduct.find((i) => i.colourEn === colourEn) ?? forProduct[0];
      return img ? emailImageUrl(img.url, siteUrl) : null;
    };

    const confirmation = (
      <OrderConfirmation
        locale={locale}
        siteUrl={siteUrl.toString()}
        number={order.number}
        name={order.contactName}
        mobile={order.mobile}
        items={order.items.map((i) => ({
          name: locale === "ar" ? i.productNameAr : i.productNameEn,
          colour: locale === "ar" ? i.colourAr : i.colourEn,
          size: i.size,
          quantity: i.quantity,
          lineTotal: i.unitPrice * i.quantity,
          image: imageFor(i.productId, i.colourEn),
        }))}
        subtotal={order.subtotal}
        shippingFee={order.shippingFee}
        total={order.total}
        governorate={address.governorate[locale]}
        addressLines={orderAddressLines(address, locale)}
        orderUrl={new URL(`/${locale}${routes.orderConfirmation(order.accessToken ?? "")}`, siteUrl).toString()}
        storePhone={settings?.phone ?? null}
        paymentMethod={order.paymentMethod}
      />
    );
    const t = createTranslator({ locale, messages: messages[locale], namespace: "email" });
    await sendEmail({
      to: order.email,
      subject: t("confirmSubject", { number: order.number }),
      ...(await renderEmail(confirmation)),
      tag: `order-${order.number}`,
    });

    if (!settings?.email) {
      console.info(`[email] no store email set in Settings, so no new-order alert for #${order.number}`);
      return;
    }
    const alert = (
      <StoreOrderAlert
        siteUrl={siteUrl.toString()}
        number={order.number}
        placedAt={order.placedAt ?? order.createdAt}
        name={order.contactName}
        mobile={order.mobile}
        email={order.email}
        governorate={address.governorate.en}
        addressLines={orderAddressLines(address, "en")}
        items={order.items.map((i) => ({
          name: i.productNameEn,
          colour: i.colourEn,
          size: i.size,
          sku: i.sku,
          quantity: i.quantity,
          lineTotal: i.unitPrice * i.quantity,
          image: imageFor(i.productId, i.colourEn),
        }))}
        shippingFee={order.shippingFee}
        total={order.total}
        paymentMethod={order.paymentMethod}
      />
    );
    const s = createTranslator({ locale: "en", messages: en, namespace: "email" });
    await sendEmail({
      to: settings.email,
      subject: s("alertSubject", { number: order.number, total: `${formatAmount(order.total)} EGP` }),
      ...(await renderEmail(alert)),
      tag: `store-alert-${order.number}`,
    });
  } catch (e) {
    console.error(`[email] order emails failed for order ${orderId}`, e);
  }
}

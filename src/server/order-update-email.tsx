import "server-only";
import { renderEmail } from "@/emails/_parts/render";
import OrderUpdate, { orderUpdateSubject, type OrderNews } from "@/emails/order-update";
import { routes } from "@/lib/routes";
import { siteUrl } from "@/lib/seo";
import { db } from "./db";
import { sendEmail } from "./email";
import { cardMoney } from "./refunds";

/** Tells the shopper what changed on their order, in the language they ordered in (S-25). Never throws. */
export async function sendOrderUpdate(orderId: number, kind: OrderNews["kind"]): Promise<void> {
  try {
    const [order, settings] = await Promise.all([
      db.order.findUnique({ where: { id: orderId }, include: { payments: true } }),
      db.storeSettings.findUnique({ where: { id: 1 }, select: { phone: true } }),
    ]);
    if (!order) return;
    const { charged } = cardMoney(order.payments);
    const news: OrderNews = { kind, ...(charged > 0 && { refund: { amount: charged, done: order.paymentStatus === "refunded" } }) };
    const locale = order.language;
    await sendEmail({
      to: order.email,
      subject: orderUpdateSubject(locale, news, order.number),
      ...(await renderEmail(
        <OrderUpdate
          locale={locale}
          siteUrl={siteUrl.toString()}
          number={order.number}
          name={order.contactName}
          orderUrl={new URL(`/${locale}${routes.order(order.accessToken ?? "")}`, siteUrl).toString()}
          storePhone={settings?.phone ?? null}
          news={news}
        />,
      )),
      tag: `order-${order.number}-${kind}`,
    });
  } catch (e) {
    console.error(`[email] ${kind} email failed for order ${orderId}`, e);
  }
}

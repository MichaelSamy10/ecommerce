import "server-only";
import { createTranslator } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { localeDir } from "@/i18n/routing";
import { formatAmount } from "@/lib/money";
import { routes } from "@/lib/routes";
import { siteUrl } from "@/lib/seo";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import { db } from "./db";
import { esc, sendEmail } from "./email";
import { orderAddressLines, type AddressSnapshot } from "./orders";

const messages = { ar, en } as const;

/**
 * Order confirmation to the shopper, in the language they ordered in, and a new-order alert to the
 * store (FR-025, S-25). Called after the order is saved; never throws.
 */
export async function sendOrderEmails(orderId: number): Promise<void> {
  try {
    const order = await db.order.findUnique({ where: { id: orderId }, include: { items: { orderBy: { id: "asc" } } } });
    const settings = await db.storeSettings.findUnique({ where: { id: 1 } });
    if (!order) return;

    const locale = order.language as Locale;
    const t = createTranslator({ locale, messages: messages[locale], namespace: "email" });
    const tm = createTranslator({ locale, messages: messages[locale], namespace: "money" });
    const money = (piastres: number) => tm("amount", { amount: formatAmount(piastres) });
    const address = order.addressSnapshot as AddressSnapshot;
    const lines = orderAddressLines(address, locale);
    const link = new URL(`/${locale}${routes.orderConfirmation(order.accessToken ?? "")}`, siteUrl).toString();
    const items = order.items.map((i) => ({
      name: locale === "ar" ? i.productNameAr : i.productNameEn,
      detail: `${locale === "ar" ? i.colourAr : i.colourEn} · ${i.size} · ×${i.quantity}`,
      price: money(i.unitPrice * i.quantity),
    }));
    const governorate = address.governorate[locale];
    const contact = settings?.phone ? t("contactPhone", { phone: settings.phone }) : t("contactReply");

    const rows = [
      ...items.map((i) => row(`${esc(i.name)}<br><span style="color:#5a544c;font-size:13px">${esc(i.detail)}</span>`, esc(i.price))),
      row(esc(t("subtotal")), esc(money(order.subtotal))),
      row(esc(t("delivery", { governorate })), esc(money(order.shippingFee))),
      row(`<strong>${esc(t("total"))}</strong>`, `<strong>${esc(money(order.total))}</strong>`),
    ].join("");

    const dir = localeDir(locale);
    const html = `<!doctype html><html lang="${locale}" dir="${dir}"><body style="margin:0;background:#f7f3ee;font-family:Arial,Tahoma,sans-serif;color:#1c1b19">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f3ee"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px" dir="${dir}">
<tr><td style="padding:24px 24px 8px;font-size:22px;font-weight:bold;text-align:center"><span dir="ltr">Daily Wear</span></td></tr>
<tr><td style="padding:8px 24px;text-align:center"><h1 style="margin:0;font-size:20px">${esc(t("confirmHeading"))}</h1>
<p style="margin:8px 0 0;font-size:15px">${esc(t("orderNumber"))} <strong dir="ltr">#${order.number}</strong></p>
<p style="margin:8px 0 0;font-size:14px;color:#5a544c;line-height:1.6">${esc(t("confirmIntro", { mobile: "\u2066" + order.mobile + "\u2069" }))}</p></td></tr>
<tr><td style="padding:16px 24px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">${rows}</table>
<p style="margin:12px 0 0;font-size:14px">${esc(t("paymentCod"))}</p></td></tr>
<tr><td style="padding:0 24px 16px;font-size:14px;line-height:1.6"><strong>${esc(t("deliverTo"))}</strong><br>${lines.map(esc).join("<br>")}</td></tr>
<tr><td align="center" style="padding:8px 24px 24px"><a href="${esc(link)}" style="display:inline-block;background:#1c1b19;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 28px;border-radius:12px">${esc(t("viewOrder"))}</a></td></tr>
<tr><td style="padding:16px 24px 24px;border-top:1px solid #e4ddd3;font-size:13px;color:#5a544c;text-align:center">${esc(contact)}</td></tr>
</table></td></tr></table></body></html>`;

    const text = [
      t("confirmHeading"),
      `${t("orderNumber")} #${order.number}`,
      t("confirmIntro", { mobile: order.mobile }),
      "",
      ...items.map((i) => `${i.name} (${i.detail}): ${i.price}`),
      `${t("subtotal")}: ${money(order.subtotal)}`,
      `${t("delivery", { governorate })}: ${money(order.shippingFee)}`,
      `${t("total")}: ${money(order.total)}`,
      t("paymentCod"),
      "",
      t("deliverTo"),
      ...lines,
      "",
      `${t("viewOrder")}: ${link}`,
      "",
      contact,
    ].join("\n");

    await sendEmail({ to: order.email, subject: t("confirmSubject", { number: order.number }), html, text, tag: `order-${order.number}` });

    // The store's alert is in English, with what staff need to call and confirm.
    if (settings?.email) {
      const s = createTranslator({ locale: "en", messages: en, namespace: "email" });
      const alert = [
        s("alertIntro", { number: order.number }),
        `${order.contactName} · ${order.mobile} · ${order.email}`,
        ...orderAddressLines(address, "en"),
        "",
        ...order.items.map((i) => `${i.productNameEn} (${i.colourEn} · ${i.size} · ${i.sku}) ×${i.quantity}`),
        `Total: ${formatAmount(order.total)} EGP · Cash on delivery`,
      ].join("\n");
      await sendEmail({
        to: settings.email,
        subject: s("alertSubject", { number: order.number, total: `${formatAmount(order.total)} EGP` }),
        html: `<!doctype html><html lang="en"><body><pre style="font-family:Arial,sans-serif;font-size:14px">${esc(alert)}</pre></body></html>`,
        text: alert,
        tag: `store-alert-${order.number}`,
      });
    } else {
      console.info(`[email] no store email set in Settings, so no new-order alert for #${order.number}`);
    }
  } catch (e) {
    console.error(`[email] order emails failed for order ${orderId}`, e);
  }
}

function row(label: string, value: string): string {
  return `<tr><td style="padding:6px 0;border-bottom:1px solid #eee8df">${label}</td><td style="padding:6px 0;border-bottom:1px solid #eee8df;text-align:end;white-space:nowrap">${value}</td></tr>`;
}

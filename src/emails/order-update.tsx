import { createTranslator } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { formatDate } from "@/lib/dates";
import { formatAmount } from "@/lib/money";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import { ltr, Notice } from "./_parts/Notice";

/** What happened to the order, with what the shopper needs to know about it. */
export type OrderNews =
  | { kind: "cancelled"; /** card money: given back, or still to be */ refund?: { amount: number; done: boolean } }
  | { kind: "confirmed" }
  | { kind: "shipped"; tracking: string }
  | { kind: "delivered"; /** null when nothing in it can be returned */ returnUntil: Date | null }
  | { kind: "refunded"; amount: number; to: "card" | "bank" | "wallet" }
  | { kind: "return_requested" }
  | { kind: "return_approved"; /** the store's note, if any */ note: string }
  | { kind: "return_rejected"; note: string };

export type OrderUpdateProps = {
  locale: Locale;
  siteUrl: string;
  number: number;
  name: string;
  orderUrl: string;
  storePhone: string | null;
  news: OrderNews;
};

const translator = (locale: Locale) => createTranslator({ locale, messages: locale === "ar" ? ar : en });

export const orderUpdateSubject = (locale: Locale, news: OrderNews, number: number) => translator(locale)(`orderEmail.${news.kind}.subject`, { number });

/** A short email about one order: its next steps (J-20), cancelled (J-13), a return asked for (J-14) and handled (J-21) (S-25). */
export default function OrderUpdate({ locale, siteUrl, number, name, orderUrl, storePhone, news }: OrderUpdateProps) {
  const t = translator(locale);
  const money = (amount: number) => t("money.amount", { amount: formatAmount(amount) });
  const text = [t(`orderEmail.${news.kind}.text`, { number })];
  if (news.kind === "cancelled" && news.refund) text.push(t(news.refund.done ? "orderEmail.refundDone" : "orderEmail.refundSoon", { amount: money(news.refund.amount) }));
  if (news.kind === "shipped") text.push(t("orderEmail.tracking", { tracking: ltr(news.tracking) }));
  if (news.kind === "delivered" && news.returnUntil) text.push(t("orderEmail.returnUntil", { date: formatDate(news.returnUntil, locale) }));
  if (news.kind === "refunded") text.push(t(news.to === "card" ? "orderEmail.refundDone" : news.to === "bank" ? "orderEmail.refundDoneBank" : "orderEmail.refundDoneWallet", { amount: money(news.amount) }));
  if ((news.kind === "return_approved" || news.kind === "return_rejected") && news.note) text.push(t("orderEmail.storeNote", { note: news.note }));
  return (
    <Notice
      {...{ locale, siteUrl, storePhone, name, text }}
      preview={text[0]}
      heading={t(`orderEmail.${news.kind}.heading`)}
      button={{ label: t("email.viewOrder"), href: orderUrl }}
      reason={t("email.footerReason")}
    />
  );
}

OrderUpdate.PreviewProps = {
  locale: "en",
  siteUrl: "http://localhost:3001",
  number: 100245,
  name: "Mariam Ahmed",
  orderUrl: "http://localhost:3001/en/order?key=preview",
  storePhone: null,
  news: { kind: "cancelled", refund: { amount: 201000, done: true } },
} satisfies OrderUpdateProps as OrderUpdateProps;

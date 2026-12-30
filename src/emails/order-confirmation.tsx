import { createTranslator } from "next-intl";
import { Button, Column, Heading, Hr, Img, Row, Section, Text } from "react-email";
import type { Locale } from "@/i18n/routing";
import { formatAmount, type Piastres } from "@/lib/money";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import { colors, fonts, SectionTitle, Shell, sides } from "./_parts/Shell";

export type OrderConfirmationProps = {
  locale: Locale;
  siteUrl: string;
  number: number;
  name: string;
  mobile: string;
  items: { name: string; colour: string; size: string; quantity: number; lineTotal: Piastres; image: string | null }[];
  subtotal: Piastres;
  shippingFee: Piastres;
  total: Piastres;
  governorate: string;
  addressLines: string[];
  /** The confirmation page, with the order's secret code */
  orderUrl: string;
  storePhone: string | null;
  /** card orders are emailed once paid (J-07); cash on delivery when placed */
  paymentMethod?: "cod" | "card";
};

// Phone numbers and order numbers read left to right inside Arabic text.
const ltr = (value: string | number) => `\u2066${value}\u2069`;

/** Sent to the shopper when a cash on delivery order is placed (FR-025, S-25), in their language. */
export default function OrderConfirmation(props: OrderConfirmationProps) {
  const { locale, siteUrl, number, name, mobile, items, subtotal, shippingFee, total, governorate, addressLines, orderUrl, storePhone, paymentMethod = "cod" } =
    props;
  const messages = locale === "ar" ? ar : en;
  const t = createTranslator({ locale, messages, namespace: "email" });
  const tm = createTranslator({ locale, messages, namespace: "money" });
  const money = (p: Piastres) => tm("amount", { amount: formatAmount(p) });
  const { start, end } = sides(locale);

  return (
    <Shell
      locale={locale}
      siteUrl={siteUrl}
      preview={t("preview", { number: ltr(number), mobile: ltr(mobile) })}
      footer={
        <>
          {storePhone ? t("contactPhone", { phone: ltr(storePhone) }) : t("contactReply")}
          <br />
          {t("footerReason")}
        </>
      }
    >
      {/* Tick, thanks and the order number */}
      <Section style={{ textAlign: "center" }}>
        <table role="presentation" align="center" cellPadding={0} cellSpacing={0} style={{ margin: "0 auto 16px" }}>
          <tbody>
            <tr>
              <td
                width={56}
                height={56}
                style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.accent, color: "#ffffff", fontSize: 28, fontWeight: 700, textAlign: "center", lineHeight: "56px" }}
              >
                ✓
              </td>
            </tr>
          </tbody>
        </table>
        <Text style={{ margin: "0 0 4px", fontSize: 15, color: colors.muted }}>{t("greeting", { name })}</Text>
        <Heading as="h1" style={{ margin: 0, fontFamily: fonts.heading, fontSize: 24, lineHeight: "32px", fontWeight: 700 }}>
          {t("confirmHeading")}
        </Heading>
        <Text style={{ margin: "8px 0 0", fontSize: 15, color: colors.muted }}>
          {t("orderNumber")}{" "}
          <strong dir="ltr" style={{ color: colors.ink }}>
            #{number}
          </strong>
        </Text>
      </Section>

      {/* What happens next */}
      <Section style={{ marginTop: 28, backgroundColor: colors.accentSoft, borderRadius: 12, padding: "18px 20px" }}>
        <SectionTitle align={start}>{t("nextTitle")}</SectionTitle>
        {[t("nextCall", { mobile: ltr(mobile) }), t("nextShip"), paymentMethod === "card" ? t("nextPaid", { total: money(total) }) : t("nextPay", { total: money(total) })].map((step, i) => (
          <Row key={i} style={{ marginTop: i ? 10 : 0 }}>
            <Column width={32} style={{ width: 32, verticalAlign: "top" }}>
              <table role="presentation" cellPadding={0} cellSpacing={0}>
                <tbody>
                  <tr>
                    <td
                      width={22}
                      height={22}
                      style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: colors.accent, color: "#ffffff", fontSize: 12, fontWeight: 700, textAlign: "center", lineHeight: "22px" }}
                    >
                      {i + 1}
                    </td>
                  </tr>
                </tbody>
              </table>
            </Column>
            <Column style={{ fontSize: 14, lineHeight: "22px", textAlign: start }}>{step}</Column>
          </Row>
        ))}
      </Section>

      {/* Items */}
      <Section style={{ marginTop: 28 }}>
        <SectionTitle align={start}>{t("itemsTitle")}</SectionTitle>
        {items.map((item, i) => (
          <Row key={i} style={{ borderTop: i ? `1px solid ${colors.lineSoft}` : undefined }}>
            <Column width={88} style={{ width: 88, padding: "12px 0", verticalAlign: "top" }}>
              {item.image ? (
                <Img src={item.image} width={72} height={96} alt={item.name} style={{ borderRadius: 8, backgroundColor: colors.sand, objectFit: "cover" }} />
              ) : (
                <div style={{ width: 72, height: 96, borderRadius: 8, backgroundColor: colors.sand }} />
              )}
            </Column>
            <Column style={{ padding: "12px 0", verticalAlign: "top", textAlign: start }}>
              <Text style={{ margin: 0, fontSize: 15, fontWeight: 600, lineHeight: "22px" }}>{item.name}</Text>
              <Text style={{ margin: "4px 0 0", fontSize: 13, lineHeight: "20px", color: colors.muted }}>
                {t("itemDetail", { colour: item.colour, size: item.size, quantity: item.quantity })}
              </Text>
            </Column>
            <Column width={104} style={{ width: 104, padding: "12px 0", verticalAlign: "top", textAlign: end, whiteSpace: "nowrap", fontSize: 15, fontWeight: 600 }}>
              {money(item.lineTotal)}
            </Column>
          </Row>
        ))}
        <Hr style={{ margin: "4px 0 12px", borderColor: colors.line }} />
        <Amount label={t("subtotal")} value={money(subtotal)} start={start} end={end} />
        <Amount label={t("delivery", { governorate })} value={money(shippingFee)} start={start} end={end} />
        <Hr style={{ margin: "12px 0", borderColor: colors.line }} />
        <Amount label={t("total")} value={money(total)} start={start} end={end} strong />
      </Section>

      {/* Delivery and payment */}
      <Section style={{ marginTop: 24, border: `1px solid ${colors.line}`, borderRadius: 12, padding: "16px 20px" }}>
        <Text style={{ margin: 0, fontSize: 13, fontWeight: 600, color: colors.muted, textAlign: start }}>{t("deliverTo")}</Text>
        <Text style={{ margin: "4px 0 0", fontSize: 14, lineHeight: "22px", textAlign: start }}>
          {name} · <span dir="ltr">{mobile}</span>
          {addressLines.map((line) => (
            <span key={line}>
              <br />
              {line}
            </span>
          ))}
        </Text>
        <Text style={{ margin: "14px 0 0", fontSize: 13, fontWeight: 600, color: colors.muted, textAlign: start }}>{t("paymentTitle")}</Text>
        <Text style={{ margin: "4px 0 0", fontSize: 14, lineHeight: "22px", textAlign: start }}>{paymentMethod === "card" ? t("paymentCard") : t("paymentCod")}</Text>
      </Section>

      <Section style={{ marginTop: 28, textAlign: "center" }}>
        <Button
          href={orderUrl}
          style={{ backgroundColor: colors.ink, color: "#ffffff", borderRadius: 12, padding: "14px 32px", fontSize: 15, fontWeight: 600, textDecoration: "none" }}
        >
          {t("viewOrder")}
        </Button>
      </Section>
    </Shell>
  );
}

function Amount({ label, value, start, end, strong }: { label: string; value: string; start: string; end: string; strong?: boolean }) {
  const size = strong ? 17 : 14;
  return (
    <Row>
      <Column style={{ padding: "3px 0", fontSize: size, fontWeight: strong ? 700 : 400, color: strong ? colors.ink : colors.muted, textAlign: start as "left" }}>
        {label}
      </Column>
      <Column style={{ padding: "3px 0", fontSize: size, fontWeight: strong ? 700 : 400, textAlign: end as "right", whiteSpace: "nowrap" }}>{value}</Column>
    </Row>
  );
}

OrderConfirmation.PreviewProps = {
  locale: "en",
  siteUrl: "http://localhost:3001",
  number: 100031,
  name: "Mariam Ahmed",
  mobile: "01012345678",
  items: [
    { name: "Wide-sleeve linen dress", colour: "Beige", size: "M", quantity: 1, lineTotal: 125000, image: "http://localhost:3001/images/email/products/linen-dress-beige.png" },
    { name: "Kids’ cotton T-shirt", colour: "Yellow", size: "8Y", quantity: 2, lineTotal: 70000, image: "http://localhost:3001/images/email/products/kids-tee-yellow.png" },
  ],
  subtotal: 195000,
  shippingFee: 6000,
  total: 201000,
  governorate: "Giza",
  addressLines: ["Giza, Dokki", "12 Tahrir St, Building 4, Floor 3"],
  orderUrl: "http://localhost:3001/en/checkout/confirmation?order=preview",
  storePhone: null,
} satisfies OrderConfirmationProps;

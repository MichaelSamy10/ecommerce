import { createTranslator } from "next-intl";
import { Column, Heading, Hr, Img, Row, Section, Text } from "react-email";
import { formatAmount, type Piastres } from "@/lib/money";
import { routes } from "@/lib/routes";
import en from "../../messages/en.json";
import { colors, fonts, SectionTitle, Shell } from "./_parts/Shell";

export type StoreOrderAlertProps = {
  siteUrl: string;
  number: number;
  placedAt: Date;
  name: string;
  mobile: string;
  email: string;
  governorate: string;
  addressLines: string[];
  items: { name: string; colour: string; size: string; sku: string; quantity: number; lineTotal: Piastres; image: string | null }[];
  shippingFee: Piastres;
  total: Piastres;
  /** card: already paid, nothing for the courier to collect */
  paymentMethod?: "cod" | "card";
};

/** The new-order alert to the store's email (FR-025). Always English: it's for staff. */
export default function StoreOrderAlert(props: StoreOrderAlertProps) {
  const { siteUrl, number, placedAt, name, mobile, email, governorate, addressLines, items, shippingFee, total, paymentMethod = "cod" } = props;
  const t = createTranslator({ locale: "en", messages: en, namespace: "email" });
  const tm = createTranslator({ locale: "en", messages: en, namespace: "money" });
  const money = (p: Piastres) => tm("amount", { amount: formatAmount(p) });
  const placed = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" }).format(placedAt);

  return (
    <Shell locale="en" siteUrl={siteUrl} preview={t("alertPreview", { name, governorate })} footer={t("alertPlaced", { date: placed })}>
      <Heading as="h1" style={{ margin: 0, fontFamily: fonts.heading, fontSize: 22, lineHeight: "30px", fontWeight: 700 }}>
        {t("alertHeading", { number })}
      </Heading>
      <Text style={{ margin: "6px 0 0", fontSize: 14, lineHeight: "22px", color: colors.muted }}>{t("alertIntro")}</Text>
      <Text style={{ margin: "6px 0 0", fontSize: 14, lineHeight: "22px" }}>
        <a href={new URL(`/en${routes.admin.order(number)}`, siteUrl).toString()} style={{ color: colors.accent, fontWeight: 600 }}>
          {t("alertOpen")}
        </a>
      </Text>

      <Section style={{ marginTop: 20, backgroundColor: colors.accentSoft, borderRadius: 12, padding: "16px 20px" }}>
        <SectionTitle align="left">{t("alertCustomer")}</SectionTitle>
        <Text style={{ margin: 0, fontSize: 14, lineHeight: "22px" }}>
          <strong>{name}</strong> · <a href={`tel:${mobile}`} style={{ color: colors.accent }}>{mobile}</a> ·{" "}
          <a href={`mailto:${email}`} style={{ color: colors.accent }}>
            {email}
          </a>
          {addressLines.map((line) => (
            <span key={line}>
              <br />
              {line}
            </span>
          ))}
        </Text>
      </Section>

      <Section style={{ marginTop: 20 }}>
        <SectionTitle align="left">{t("alertItems")}</SectionTitle>
        {items.map((item, i) => (
          <Row key={i} style={{ borderTop: i ? `1px solid ${colors.lineSoft}` : undefined }}>
            <Column width={64} style={{ width: 64, padding: "10px 0", verticalAlign: "top" }}>
              {item.image && <Img src={item.image} width={48} height={64} alt="" style={{ borderRadius: 6, backgroundColor: colors.sand }} />}
            </Column>
            <Column style={{ padding: "10px 0", verticalAlign: "top" }}>
              <Text style={{ margin: 0, fontSize: 14, fontWeight: 600, lineHeight: "20px" }}>
                {item.quantity} × {item.name}
              </Text>
              <Text style={{ margin: "2px 0 0", fontSize: 13, lineHeight: "20px", color: colors.muted }}>
                {item.colour} · {item.size} · <span style={{ whiteSpace: "nowrap" }}>{t("alertSku", { sku: item.sku })}</span>
              </Text>
            </Column>
            <Column width={96} style={{ width: 96, padding: "10px 0", verticalAlign: "top", textAlign: "right", whiteSpace: "nowrap", fontSize: 14 }}>
              {money(item.lineTotal)}
            </Column>
          </Row>
        ))}
        <Hr style={{ margin: "4px 0 10px", borderColor: colors.line }} />
        <Row>
          <Column style={{ fontSize: 14, color: colors.muted }}>{t("delivery", { governorate })}</Column>
          <Column style={{ fontSize: 14, textAlign: "right" }}>{money(shippingFee)}</Column>
        </Row>
        <Row style={{ marginTop: 6 }}>
          <Column style={{ fontSize: 17, fontWeight: 700 }}>{paymentMethod === "card" ? t("alertTotalPaid") : t("alertTotal")}</Column>
          <Column style={{ fontSize: 17, fontWeight: 700, textAlign: "right" }}>{money(total)}</Column>
        </Row>
      </Section>
    </Shell>
  );
}

StoreOrderAlert.PreviewProps = {
  siteUrl: "http://localhost:3001",
  number: 100031,
  placedAt: new Date("2026-12-29T10:15:00Z"),
  name: "Mariam Ahmed",
  mobile: "01012345678",
  email: "mariam@example.com",
  governorate: "Giza",
  addressLines: ["Giza, Dokki", "12 Tahrir St, Building 4, Floor 3", "Next to the pharmacy"],
  items: [
    { name: "Wide-sleeve linen dress", colour: "Beige", size: "M", sku: "DW-LD-BEI-M", quantity: 1, lineTotal: 125000, image: "http://localhost:3001/images/email/products/linen-dress-beige.png" },
    { name: "Kids’ cotton T-shirt", colour: "Yellow", size: "8Y", sku: "DW-KT-YEL-8Y", quantity: 2, lineTotal: 70000, image: "http://localhost:3001/images/email/products/kids-tee-yellow.png" },
  ],
  shippingFee: 6000,
  total: 201000,
} satisfies StoreOrderAlertProps;

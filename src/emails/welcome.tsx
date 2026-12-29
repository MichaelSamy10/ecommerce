import { createTranslator } from "next-intl";
import { Button, Heading, Section, Text } from "react-email";
import type { Locale } from "@/i18n/routing";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import { colors, fonts, Shell } from "./_parts/Shell";

export type WelcomeProps = { locale: Locale; siteUrl: string; name: string; email: string; storePhone: string | null };

// Phone numbers and emails read left to right inside Arabic text.
const ltr = (value: string) => `\u2066${value}\u2069`;

/** Sent when a shopper creates an account (J-08, FR-025, S-25), in the language they used. */
export default function Welcome({ locale, siteUrl, name, email, storePhone }: WelcomeProps) {
  const t = createTranslator({ locale, messages: locale === "ar" ? ar : en, namespace: "email" });
  return (
    <Shell
      locale={locale}
      siteUrl={siteUrl}
      preview={t("welcomePreview")}
      footer={
        <>
          {storePhone ? t("contactPhone", { phone: ltr(storePhone) }) : t("contactReply")}
          <br />
          {t("welcomeReason")}
        </>
      }
    >
      <Section style={{ textAlign: "center" }}>
        <Text style={{ margin: "0 0 4px", fontSize: 15, color: colors.muted }}>{t("greeting", { name })}</Text>
        <Heading as="h1" style={{ margin: 0, fontFamily: fonts.heading, fontSize: 24, lineHeight: "32px", fontWeight: 700 }}>
          {t("welcomeHeading")}
        </Heading>
        <Text style={{ margin: "12px 0 24px", fontSize: 15, lineHeight: "24px" }}>{t("welcomeText", { email: ltr(email) })}</Text>
        <Button
          href={new URL(`/${locale}`, siteUrl).toString()}
          style={{ backgroundColor: colors.ink, color: "#ffffff", borderRadius: 12, padding: "14px 32px", fontSize: 15, fontWeight: 600, textDecoration: "none" }}
        >
          {t("welcomeButton")}
        </Button>
      </Section>
    </Shell>
  );
}

Welcome.PreviewProps = {
  locale: "en",
  siteUrl: "http://localhost:3001",
  name: "Mariam Ahmed",
  email: "mariam@example.com",
  storePhone: null,
} satisfies WelcomeProps as WelcomeProps;

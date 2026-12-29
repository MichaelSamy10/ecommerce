import { createTranslator } from "next-intl";
import type { Locale } from "@/i18n/routing";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import { ltr, Notice } from "./_parts/Notice";

export type WelcomeProps = { locale: Locale; siteUrl: string; name: string; email: string; storePhone: string | null };

/** Sent when a shopper creates an account (J-08, FR-025, S-25), in the language they used. */
export default function Welcome({ locale, siteUrl, name, email, storePhone }: WelcomeProps) {
  const t = createTranslator({ locale, messages: locale === "ar" ? ar : en, namespace: "email" });
  return (
    <Notice
      {...{ locale, siteUrl, storePhone, name }}
      preview={t("welcomePreview")}
      heading={t("welcomeHeading")}
      text={[t("welcomeText", { email: ltr(email) })]}
      button={{ label: t("welcomeButton"), href: new URL(`/${locale}`, siteUrl).toString() }}
      reason={t("welcomeReason")}
    />
  );
}

Welcome.PreviewProps = {
  locale: "en",
  siteUrl: "http://localhost:3001",
  name: "Mariam Ahmed",
  email: "mariam@example.com",
  storePhone: null,
} satisfies WelcomeProps as WelcomeProps;

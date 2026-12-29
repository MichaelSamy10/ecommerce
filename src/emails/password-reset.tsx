import { createTranslator } from "next-intl";
import type { Locale } from "@/i18n/routing";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import { Notice } from "./_parts/Notice";

export type PasswordResetProps = { locale: Locale; siteUrl: string; name: string; link: string; storePhone: string | null };

/** The link to choose a new password (J-10, FR-019, S-25). */
export default function PasswordReset({ locale, siteUrl, name, link, storePhone }: PasswordResetProps) {
  const t = createTranslator({ locale, messages: locale === "ar" ? ar : en, namespace: "email" });
  return (
    <Notice
      {...{ locale, siteUrl, storePhone, name }}
      preview={t("resetPreview")}
      heading={t("resetHeading")}
      text={[t("resetText"), t("resetIgnore")]}
      button={{ label: t("resetButton"), href: link }}
      reason={t("resetReason")}
    />
  );
}

PasswordReset.PreviewProps = {
  locale: "en",
  siteUrl: "http://localhost:3001",
  name: "Mariam Ahmed",
  link: "http://localhost:3001/en/reset-password?token=preview",
  storePhone: null,
} satisfies PasswordResetProps as PasswordResetProps;

import { createTranslator } from "next-intl";
import type { ReactNode } from "react";
import { Button, Heading, Section, Text } from "react-email";
import type { Locale } from "@/i18n/routing";
import ar from "../../../messages/ar.json";
import en from "../../../messages/en.json";
import { colors, fonts, Shell } from "./Shell";

/** Phone numbers and emails read left to right inside Arabic text. */
export const ltr = (value: string) => `\u2066${value}\u2069`;

type NoticeProps = {
  locale: Locale;
  siteUrl: string;
  storePhone: string | null;
  preview: string;
  name: string;
  heading: string;
  /** one paragraph each */
  text: ReactNode[];
  button?: { label: string; href: string };
  /** why this email was sent */
  reason: string;
};

/** A short email: greeting, heading, a few lines and one button. */
export function Notice({ locale, siteUrl, storePhone, preview, name, heading, text, button, reason }: NoticeProps) {
  const t = createTranslator({ locale, messages: locale === "ar" ? ar : en, namespace: "email" });
  return (
    <Shell
      locale={locale}
      siteUrl={siteUrl}
      preview={preview}
      footer={
        <>
          {storePhone ? t("contactPhone", { phone: ltr(storePhone) }) : t("contactReply")}
          <br />
          {reason}
        </>
      }
    >
      <Section style={{ textAlign: "center" }}>
        <Text style={{ margin: "0 0 4px", fontSize: 15, color: colors.muted }}>{t("greeting", { name })}</Text>
        <Heading as="h1" style={{ margin: "0 0 12px", fontFamily: fonts.heading, fontSize: 24, lineHeight: "32px", fontWeight: 700 }}>
          {heading}
        </Heading>
        {text.map((line, i) => (
          <Text key={i} style={{ margin: "0 0 12px", fontSize: 15, lineHeight: "24px" }}>
            {line}
          </Text>
        ))}
        {button && (
          <Button
            href={button.href}
            style={{ marginTop: 12, backgroundColor: colors.ink, color: "#ffffff", borderRadius: 12, padding: "14px 32px", fontSize: 15, fontWeight: 600, textDecoration: "none" }}
          >
            {button.label}
          </Button>
        )}
      </Section>
    </Shell>
  );
}

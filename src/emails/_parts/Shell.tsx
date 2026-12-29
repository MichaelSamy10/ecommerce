import type { ReactNode } from "react";
import { Body, Container, Head, Html, Link, Preview, Section, Text } from "react-email";
import { localeDir, type Locale } from "@/i18n/routing";

/** The site's colours (src/app/globals.css). Emails can't use CSS variables, so they're repeated here. */
export const colors = {
  ground: "#f7f3ee",
  surface: "#ffffff",
  ink: "#1c1b19",
  muted: "#5a544c",
  line: "#e4ddd3",
  lineSoft: "#eee8df",
  accent: "#0e5a52",
  accentSoft: "#e3eeec",
  sand: "#e8dfd3",
};

// The site's fonts where the mail app can load them (Apple Mail, iOS); the rest fall back.
const fontsUrl =
  "https://fonts.googleapis.com/css2?family=Alexandria:wght@600;700&family=IBM+Plex+Sans+Arabic:wght@400;600&display=swap";
export const fonts = {
  body: "'IBM Plex Sans Arabic', 'Segoe UI', Tahoma, Arial, sans-serif",
  heading: "Alexandria, 'IBM Plex Sans Arabic', 'Segoe UI', Tahoma, Arial, sans-serif",
};

/**
 * Text alignment for the email's language. Mail apps don't understand logical CSS (start/end),
 * so emails are the one place that uses left and right, chosen by direction.
 */
export function sides(locale: Locale) {
  const rtl = localeDir(locale) === "rtl";
  return { start: rtl ? ("right" as const) : ("left" as const), end: rtl ? ("left" as const) : ("right" as const) };
}

type ShellProps = {
  locale: Locale;
  siteUrl: string;
  /** The line mail apps show after the subject */
  preview: string;
  footer: ReactNode;
  children: ReactNode;
};

/** The frame every email shares: background, white card, the Daily Wear name, and a footer. */
export function Shell({ locale, siteUrl, preview, footer, children }: ShellProps) {
  const dir = localeDir(locale);
  return (
    <Html lang={locale} dir={dir}>
      <Head>
        <meta name="color-scheme" content="light" />
        <meta name="supported-color-schemes" content="light" />
        <link href={fontsUrl} rel="stylesheet" />
      </Head>
      <Preview>{preview}</Preview>
      <Body style={{ margin: 0, padding: "24px 12px", backgroundColor: colors.ground, fontFamily: fonts.body, color: colors.ink }}>
        <Container style={{ maxWidth: 560, width: "100%" }} dir={dir}>
          <Section style={{ padding: "8px 0 20px", textAlign: "center" }}>
            <Link
              href={new URL(`/${locale}`, siteUrl).toString()}
              dir="ltr"
              style={{ fontFamily: fonts.heading, fontSize: 24, fontWeight: 700, color: colors.ink, textDecoration: "none" }}
            >
              Daily Wear
            </Link>
          </Section>
          <Section style={{ backgroundColor: colors.surface, borderRadius: 16, padding: "32px 28px" }}>{children}</Section>
          <Section style={{ padding: "20px 12px 0", textAlign: "center" }}>
            <Text style={{ margin: 0, fontSize: 13, lineHeight: "20px", color: colors.muted }}>{footer}</Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

/** The heading of one part of the card, e.g. "Your order". */
export function SectionTitle({ children, align }: { children: ReactNode; align: "left" | "right" }) {
  return (
    <Text style={{ margin: "0 0 12px", fontFamily: fonts.heading, fontSize: 16, fontWeight: 700, textAlign: align }}>
      {children}
    </Text>
  );
}

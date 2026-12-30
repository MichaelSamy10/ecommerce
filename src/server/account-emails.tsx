import "server-only";
import { randomBytes } from "node:crypto";
import { createTranslator } from "next-intl";
import { renderEmail } from "@/emails/_parts/render";
import PasswordReset from "@/emails/password-reset";
import Welcome from "@/emails/welcome";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import { siteUrl } from "@/lib/seo";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import { db } from "./db";
import { sendEmail } from "./email";
import { hashOf } from "./session";

const RESET_MINUTES = 60;

/** Makes a reset link and emails it, if this email has an account (J-10, FR-019). Never throws. */
export async function sendResetEmail(email: string, locale: Locale): Promise<void> {
  try {
    const [user, settings] = await Promise.all([
      db.user.findUnique({ where: { email }, select: { id: true, name: true, status: true } }),
      db.storeSettings.findUnique({ where: { id: 1 }, select: { phone: true } }),
    ]);
    if (!user || user.status !== "active") return;
    await db.passwordReset.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    const token = randomBytes(32).toString("base64url");
    const tokenHash = hashOf(token);
    await db.passwordReset.create({ data: { tokenHash, userId: user.id, expiresAt: new Date(Date.now() + RESET_MINUTES * 60_000) } });
    const link = new URL(`/${locale}${routes.resetPassword}?token=${token}`, siteUrl).toString();
    const t = createTranslator({ locale, messages: locale === "ar" ? ar : en, namespace: "email" });
    await sendEmail({
      to: email,
      subject: t("resetSubject"),
      ...(await renderEmail(
        <PasswordReset locale={locale} siteUrl={siteUrl.toString()} name={user.name} link={link} storePhone={settings?.phone ?? null} />,
      )),
      tag: `reset-${tokenHash.slice(0, 16)}`,
    });
  } catch (e) {
    console.error("[email] password reset email failed", e);
  }
}

/** Welcome email in the language used to sign up (J-08, FR-025, S-25). Never throws. */
export async function sendWelcomeEmail(userId: string): Promise<void> {
  try {
    const [user, settings] = await Promise.all([
      db.user.findUnique({ where: { id: userId } }),
      db.storeSettings.findUnique({ where: { id: 1 } }),
    ]);
    if (!user) return;
    const locale = user.language;
    const t = createTranslator({ locale, messages: locale === "ar" ? ar : en, namespace: "email" });
    await sendEmail({
      to: user.email,
      subject: t("welcomeSubject"),
      ...(await renderEmail(
        <Welcome locale={locale} siteUrl={siteUrl.toString()} name={user.name} email={user.email} storePhone={settings?.phone ?? null} />,
      )),
      tag: `welcome-${user.id}`,
    });
  } catch (e) {
    console.error(`[email] welcome email failed for user ${userId}`, e);
  }
}

import "server-only";
import { createTranslator } from "next-intl";
import { renderEmail } from "@/emails/_parts/render";
import Welcome from "@/emails/welcome";
import { siteUrl } from "@/lib/seo";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import { db } from "./db";
import { sendEmail } from "./email";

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

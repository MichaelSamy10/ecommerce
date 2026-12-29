import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AccountFrame } from "@/components/store/account/AccountFrame";
import { ForgotPasswordForm } from "@/components/store/account/ForgotPasswordForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("reset");
  return { title: t("forgotTitle"), robots: { index: false, follow: true } };
}

/** Forgot password (S-15, J-10). */
export default async function ForgotPasswordPage() {
  const t = await getTranslations("reset");
  return (
    <AccountFrame title={t("forgotTitle")} intro={t("forgotIntro")}>
      <ForgotPasswordForm />
    </AccountFrame>
  );
}

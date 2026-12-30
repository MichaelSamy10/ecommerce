import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { routes } from "@/lib/routes";
import { requireCustomer } from "@/server/account-page";
import { PasswordForm } from "@/components/store/account/PasswordForm";
import { ProfileForm } from "@/components/store/account/ProfileForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account");
  return { title: t("title"), robots: { index: false, follow: false } };
}

/** My account → Profile (S-17, J-11). */
export default async function ProfilePage() {
  const t = await getTranslations("account");
  return (
    <>
      <h1 className="m-0 font-heading text-2xl font-semibold lg:text-[28px]">{t("profile")}</h1>
      <Suspense fallback={<div className="h-[420px] animate-pulse rounded-card bg-surface" />}>
        <Profile />
      </Suspense>
    </>
  );
}

async function Profile() {
  const { user } = await requireCustomer(routes.account);
  const { name, email, mobile, marketingOptIn } = user;
  return (
    <>
      <ProfileForm profile={{ name, email, mobile, marketingOptIn }} />
      <PasswordForm />
    </>
  );
}

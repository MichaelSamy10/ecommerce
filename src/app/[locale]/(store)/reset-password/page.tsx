import { Suspense } from "react";
import type { Metadata } from "next";
import { locale as localeParam } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { Link, redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import { isResetLinkValid } from "@/server/password-reset";
import { getCurrentUser } from "@/server/session";
import { AccountFrame } from "@/components/store/account/AccountFrame";
import { ResetPasswordForm } from "@/components/store/account/ResetPasswordForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("reset");
  // The address holds a secret: never indexed, never sent on as a referrer.
  return { title: t("title"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

/** Choose a new password (S-16, J-10), from the link in the email: ?token=<secret>. */
export default function ResetPasswordPage({ searchParams }: PageProps<"/[locale]/reset-password">) {
  return (
    <Suspense fallback={<div className="mx-auto h-[480px] max-w-[480px] animate-pulse" />}>
      <Reset searchParams={searchParams} />
    </Suspense>
  );
}

async function Reset({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { token } = await searchParams;
  const t = await getTranslations("reset");
  if (typeof token === "string" && (await isResetLinkValid(token))) {
    return (
      <AccountFrame title={t("title")} intro={t("intro")}>
        <ResetPasswordForm token={token} />
      </AccountFrame>
    );
  }
  // The link was just used here: the shopper is signed in and on the way to their account.
  const user = await getCurrentUser();
  if (user) redirect({ href: user.role === "admin" ? routes.admin.home : routes.account, locale: (await localeParam()) as Locale });
  return (
    <AccountFrame title={t("expired")} intro={t("expiredText")}>
      <Link
        href={routes.forgotPassword}
        className="flex h-[52px] items-center justify-center rounded-control bg-ink text-base font-semibold text-white no-underline hover:bg-ink-soft hover:text-white"
      >
        {t("sendNew")}
      </Link>
    </AccountFrame>
  );
}

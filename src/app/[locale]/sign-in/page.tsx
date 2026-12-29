import { Suspense } from "react";
import type { Metadata } from "next";
import { locale as localeParam } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { safeNext } from "@/lib/account";
import { getCurrentUser } from "@/server/session";
import { AccountFrame } from "@/components/store/account/AccountFrame";
import { SignInForm } from "@/components/store/account/SignInForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("signIn");
  // The page to return to can be an order's private link: never sent on as a referrer.
  return { title: t("title"), robots: { index: false, follow: true }, referrer: "no-referrer" };
}

/** Sign in (S-13, J-09). `?next=` is the page to return to. */
export default async function SignInPage({ searchParams }: PageProps<"/[locale]/sign-in">) {
  const t = await getTranslations("signIn");
  return (
    <AccountFrame title={t("title")} intro={t("intro")}>
      <Suspense fallback={<div className="h-[360px] animate-pulse rounded-card bg-surface" />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </AccountFrame>
  );
}

async function Form({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const destination = safeNext((await searchParams).next);
  const locale = (await localeParam()) as Locale;
  if (await getCurrentUser()) redirect({ href: destination, locale });
  return <SignInForm destination={destination} />;
}

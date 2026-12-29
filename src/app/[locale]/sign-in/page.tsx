import { Suspense } from "react";
import type { Metadata } from "next";
import { locale as localeParam } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { safeNext } from "@/lib/account";
import { getCurrentUser } from "@/server/session";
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
    <div className="mx-auto flex max-w-[480px] flex-col gap-5 px-4 pb-12 pt-6 lg:pb-16 lg:pt-10">
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 font-heading text-2xl font-semibold lg:text-[28px]">{t("title")}</h1>
        <p className="m-0 text-[15px] text-muted">{t("intro")}</p>
      </div>
      <Suspense fallback={<div className="h-[360px] animate-pulse rounded-card bg-surface" />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const destination = safeNext((await searchParams).next);
  const locale = (await localeParam()) as Locale;
  if (await getCurrentUser()) redirect({ href: destination, locale });
  return <SignInForm destination={destination} />;
}

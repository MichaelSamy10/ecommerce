import { Suspense } from "react";
import type { Metadata } from "next";
import { locale as localeParam } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { afterSignUp } from "@/lib/account";
import { getOrderByToken } from "@/server/orders";
import { getCurrentUser } from "@/server/session";
import { SignUpForm } from "@/components/store/account/SignUpForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("signUp");
  // The address can hold an order's private link: never sent on as a referrer.
  return { title: t("title"), robots: { index: false, follow: true }, referrer: "no-referrer" };
}

/**
 * Create an account (S-14, J-08). `?next=` is the page to return to; `?order=` comes from "Save your
 * details" on the confirmation page and fills in the name, email and mobile (FR-037).
 */
export default async function SignUpPage({ searchParams }: PageProps<"/[locale]/sign-up">) {
  const t = await getTranslations("signUp");
  return (
    <div className="mx-auto flex max-w-[480px] flex-col gap-5 px-4 pb-12 pt-6 lg:pb-16 lg:pt-10">
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 font-heading text-2xl font-semibold lg:text-[28px]">{t("title")}</h1>
        <p className="m-0 text-[15px] text-muted">{t("intro")}</p>
      </div>
      <Suspense fallback={<div className="h-[560px] animate-pulse rounded-card bg-surface" />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { order: token, next } = await searchParams;
  const locale = (await localeParam()) as Locale;
  const order = typeof token === "string" ? await getOrderByToken(token) : null;
  const destination = afterSignUp(order ? token : null, next);
  if (await getCurrentUser()) redirect({ href: destination, locale });
  return (
    <SignUpForm
      prefill={order && { name: order.contactName, email: order.email, mobile: order.mobile }}
      order={order ? (token as string) : null}
      destination={destination}
    />
  );
}

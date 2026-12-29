import { Suspense } from "react";
import type { Metadata } from "next";
import { locale as localeParam } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { afterSignUp } from "@/lib/account";
import { getOrderByToken } from "@/server/orders";
import { getCurrentUser } from "@/server/session";
import { AccountFrame } from "@/components/store/account/AccountFrame";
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
    <AccountFrame title={t("title")} intro={t("intro")}>
      <Suspense fallback={<div className="h-[560px] animate-pulse rounded-card bg-surface" />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </AccountFrame>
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

import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { safeAdminNext } from "@/lib/account";
import { getAdmin } from "@/server/admin/auth";
import { getAdminLocale } from "@/server/admin/session";
import { getCurrentUser } from "@/server/session";
import { AdminSignInForm } from "@/components/admin/AdminSignInForm";
import { LanguageSwitch } from "@/components/store/LanguageSwitch";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.signIn");
  return { title: t("title"), robots: { index: false, follow: false } };
}

/** Admin sign in (S-26, J-17). `?next=` is the admin page to open afterwards. */
export default async function AdminSignInPage({ searchParams }: PageProps<"/[locale]/admin/sign-in">) {
  const t = await getTranslations("admin.signIn");
  return (
    <main id="main" className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center gap-5 px-4 py-12">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span dir="ltr" className="self-start font-heading text-lg font-bold">
            Daily Wear
          </span>
          <h1 className="m-0 font-heading text-2xl font-semibold">{t("title")}</h1>
        </div>
        <LanguageSwitch variant="long" className="text-sm" />
      </div>
      <Suspense fallback={<div className="h-[320px] animate-pulse rounded-card bg-surface" />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Form({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const next = safeAdminNext((await searchParams).next);
  if (await getAdmin()) redirect({ href: next, locale: await getAdminLocale() });
  return <AdminSignInForm destination={next} denied={(await getCurrentUser()) !== null} />;
}

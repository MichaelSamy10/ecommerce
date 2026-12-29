import { Suspense } from "react";
import type { Metadata } from "next";
import { locale as localeParam } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import { signOut } from "@/server/account-actions";
import { getCurrentUser } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account");
  return { title: t("title"), robots: { index: false, follow: false } };
}

/** My account: a first version with the customer's details and Sign out. Editing comes in J-11 (S-17). */
export default async function AccountPage() {
  const t = await getTranslations("account");
  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-5 px-4 pb-12 pt-6 lg:pb-16 lg:pt-10">
      <h1 className="m-0 font-heading text-2xl font-semibold lg:text-[28px]">{t("title")}</h1>
      <Suspense fallback={<div className="h-[240px] animate-pulse rounded-card bg-surface" />}>
        <Details />
      </Suspense>
    </div>
  );
}

async function Details() {
  const locale = (await localeParam()) as Locale;
  const [user, t, tc] = await Promise.all([getCurrentUser(), getTranslations("account"), getTranslations("checkout")]);
  if (!user) redirect({ href: { pathname: routes.signIn, query: { next: routes.account } }, locale });
  const rows = [
    { label: tc("name"), value: user.name },
    { label: tc("email"), value: <span dir="ltr">{user.email}</span> },
    { label: tc("mobile"), value: <span dir="ltr">{user.mobile}</span> },
  ];
  return (
    <section className="flex flex-col gap-5 rounded-card bg-surface p-4 lg:p-6">
      <dl className="m-0 flex flex-col gap-3.5">
        {rows.map((r) => (
          <div key={r.label} className="flex flex-col gap-0.5">
            <dt className="text-[13px] text-muted">{r.label}</dt>
            <dd className="m-0 break-words text-[15px] font-semibold">{r.value}</dd>
          </div>
        ))}
      </dl>
      <form action={signOut}>
        <input type="hidden" name="locale" value={locale} />
        <button type="submit" className="h-11 rounded-control border border-field bg-surface px-5 text-sm font-semibold text-ink hover:border-accent hover:text-accent">
          {t("signOut")}
        </button>
      </form>
    </section>
  );
}

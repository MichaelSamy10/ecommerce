"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { routes } from "@/lib/routes";
import { signOut } from "@/server/account-actions";

const item = "flex min-h-11 items-center whitespace-nowrap rounded-control px-3.5 text-[15px] no-underline";

/** My account's menu (S-17): beside the page on desktop, a row above it on phones. */
export function AccountMenu() {
  const t = useTranslations("account");
  const locale = useLocale();
  const pathname = usePathname();
  const links = [
    { href: routes.account, label: t("profile") },
    { href: routes.addresses, label: t("addresses") },
    { href: routes.orders, label: t("orders") },
  ];
  return (
    <nav aria-label={t("title")} className="flex gap-1 overflow-x-auto max-lg:-mx-4 max-lg:px-4 lg:w-[220px] lg:flex-none lg:flex-col">
      {links.map((l) => {
        const here = pathname === l.href;
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={here ? "page" : undefined}
            className={`${item} ${here ? "bg-accent-soft font-semibold text-accent" : "text-ink hover:text-accent"}`}
          >
            {l.label}
          </Link>
        );
      })}
      <form action={signOut}>
        <input type="hidden" name="locale" value={locale} />
        <button type="submit" className={`${item} w-full cursor-pointer border-0 bg-transparent text-ink hover:text-accent`}>
          {t("signOut")}
        </button>
      </form>
    </nav>
  );
}

"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { routes } from "@/lib/routes";
import { signOut } from "@/server/account-actions";
import { LanguageSwitch } from "@/components/store/LanguageSwitch";

const item = "flex min-h-11 items-center whitespace-nowrap rounded-control px-3.5 text-[15px] no-underline";

/** The panel's sections, in menu order. */
const LINKS = [
  { key: "dashboard", href: routes.admin.home },
  { key: "orders", href: routes.admin.orders() },
  { key: "products", href: routes.admin.products },
  { key: "inventory", href: routes.admin.inventory },
  { key: "returns", href: routes.admin.returns() },
  { key: "customers", href: routes.admin.customers() },
  { key: "settings", href: routes.admin.settings() },
] as const;

/** The admin menu (S-27): a side column on desktop, a row that scrolls on phones. */
export function AdminMenu() {
  const t = useTranslations("admin");
  const locale = useLocale();
  const pathname = usePathname();
  return (
    <header className="flex flex-none flex-col gap-3 bg-surface p-4 lg:sticky lg:top-0 lg:h-dvh lg:w-[232px] lg:border-e lg:border-line lg:p-5 print:hidden">
      <div className="flex items-center justify-between gap-2 lg:mb-3">
        <Link href={routes.admin.home} className="font-heading text-lg font-bold text-ink no-underline hover:text-ink">
          <span dir="ltr">Daily Wear</span>
        </Link>
        <LanguageSwitch variant="short" className="text-sm" />
      </div>
      <nav aria-label={t("title")} className="flex gap-1 overflow-x-auto lg:flex-1 lg:flex-col">
        {LINKS.map((l) => {
          const here = l.href === routes.admin.home ? pathname === l.href : pathname.startsWith(l.href);
          return (
            <Link key={l.key} href={l.href} aria-current={here ? "page" : undefined} className={`${item} ${here ? "bg-accent-soft font-semibold text-accent" : "text-ink hover:text-accent"}`}>
              {t(`menu.${l.key}`)}
            </Link>
          );
        })}
      </nav>
      <div className="flex gap-1 text-sm lg:flex-col lg:border-t lg:border-line lg:pt-3">
        <Link href={routes.home} className={`${item} text-ink hover:text-accent`}>
          {t("viewStore")}
        </Link>
        <form action={signOut}>
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="from" value="admin" />
          <button type="submit" className={`${item} w-full border-0 bg-transparent text-ink hover:text-accent`}>
            {t("signOut")}
          </button>
        </form>
      </div>
    </header>
  );
}

import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import { getDepartments } from "@/server/catalog";
import { Icon } from "@/components/ui/Icon";
import { CartLink } from "./CartLink";
import { LanguageSwitch } from "./LanguageSwitch";
import { MobileHeaderBar } from "./MobileHeaderBar";
import { SearchForm } from "./SearchForm";

/** Announcement bar and header (S-01), mobile and desktop. */
export async function SiteHeader() {
  const [t, locale, departments] = await Promise.all([
    getTranslations(),
    getLocale() as Promise<Locale>,
    getDepartments(),
  ]);
  // Cart lands in J-05; until then the count is 0 and the badge stays hidden.
  const cartCount = 0;

  return (
    <>
      <div className="bg-accent px-4 py-[9px] text-center text-[13px] text-white lg:py-2.5 lg:text-sm">
        <span className="lg:hidden">{t("announcement.short")}</span>
        <span className="hidden lg:inline">{t("announcement.long")}</span>
      </div>

      <header className="border-b border-line bg-surface">
        <MobileHeaderBar
          departments={departments}
          end={
            <>
              <LanguageSwitch variant="short" className="text-sm" />
              <CartLink count={cartCount} />
            </>
          }
        />

        <div className="mx-auto hidden max-w-page flex-wrap items-center gap-8 px-6 py-3.5 lg:flex">
          <Link href={routes.home} aria-label={t("header.home")} className="font-heading text-2xl font-bold text-ink no-underline hover:text-ink">
            <span dir="ltr">Daily Wear</span>
          </Link>
          <nav aria-label={t("header.categories")} className="flex flex-wrap gap-1">
            {departments.map((d) => (
              <Link
                key={d.id}
                href={routes.department(d.slug)}
                className="px-3 py-2.5 text-[15px] font-semibold text-ink no-underline hover:text-accent"
              >
                {d.name[locale]}
              </Link>
            ))}
            <Link href={routes.newIn} className="px-3 py-2.5 text-[15px] font-semibold text-accent no-underline">
              {t("header.newIn")}
            </Link>
          </nav>
          <SearchForm className="min-w-[260px] flex-1" />
          <div className="flex items-center gap-1">
            <LanguageSwitch variant="long" className="text-[15px]" />
            <Link
              href={routes.account}
              aria-label={t("header.account")}
              className="flex h-11 w-11 items-center justify-center text-ink hover:text-accent"
            >
              <Icon name="user" />
            </Link>
            <CartLink count={cartCount} />
          </div>
        </div>
      </header>
    </>
  );
}

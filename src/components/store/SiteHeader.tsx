import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import { getCartCount } from "@/server/cart";
import { getDepartments } from "@/server/catalog";
import { getCurrentUser } from "@/server/session";
import { getPublicStoreInfo } from "@/server/settings";
import { AccountLink } from "./account/AccountLink";
import { AdminPanelLink } from "./account/AdminPanelLink";
import { CartLink } from "./CartLink";
import { LanguageSwitch } from "./LanguageSwitch";
import { MobileHeaderBar } from "./MobileHeaderBar";
import { NavLink } from "./NavLink";
import { SearchForm } from "./SearchForm";

/** Announcement bar and header (S-01), mobile and desktop. */
export async function SiteHeader() {
  const [t, locale, departments, store] = await Promise.all([
    getTranslations(),
    getLocale() as Promise<Locale>,
    getDepartments(),
    getPublicStoreInfo(),
  ]);

  return (
    <>
      <div className="bg-accent px-4 py-[9px] text-center text-[13px] text-white lg:py-2.5 lg:text-sm">
        <span className="lg:hidden">{t("announcement.short")}</span>
        <span className="hidden lg:inline">{t("announcement.long", { days: store.returnWindowDays })}</span>
      </div>

      <header className="border-b border-line bg-surface">
        <MobileHeaderBar
          departments={departments}
          account={<HeaderAccount variant="menu" />}
          end={
            <>
              <LanguageSwitch variant="short" className="text-sm" />
              <HeaderCart />
            </>
          }
        />

        <div className="mx-auto hidden max-w-page flex-wrap items-center gap-8 px-6 py-3.5 lg:flex">
          <Link href={routes.home} aria-label={t("header.home")} className="font-heading text-2xl font-bold text-ink no-underline hover:text-ink">
            <span dir="ltr">Daily Wear</span>
          </Link>
          <nav aria-label={t("header.categories")} className="flex flex-wrap gap-1">
            {departments.map((d) => (
              <NavLink key={d.id} href={routes.department(d.slug)} className="px-3 py-2.5 text-[15px] font-semibold no-underline">
                {d.name[locale]}
              </NavLink>
            ))}
            <NavLink href={routes.newIn} className="px-3 py-2.5 text-[15px] font-semibold no-underline">
              {t("header.newIn")}
            </NavLink>
          </nav>
          <SearchForm className="min-w-[260px] flex-1" />
          <div className="flex items-center gap-1">
            <LanguageSwitch variant="long" className="text-[15px]" />
            <HeaderAccount variant="icon" />
            <HeaderCart />
          </div>
        </div>
      </header>
    </>
  );
}

/**
 * The cart count depends on this browser's cookie, so it streams in after the prerendered header;
 * until then the icon shows without a badge. Adding to the cart refreshes it (refresh()).
 */
function HeaderCart() {
  return (
    <Suspense fallback={<CartLink count={0} />}>
      <CartCount />
    </Suspense>
  );
}

/**
 * Like the cart count, who is signed in streams in; until then the link is the guest one.
 * An admin also gets the Admin panel button: beside the account icon, or a line in the phone menu.
 */
function HeaderAccount({ variant }: { variant: "icon" | "menu" }) {
  return (
    <Suspense fallback={<AccountLink signedIn={false} variant={variant} />}>
      <CurrentAccount variant={variant} />
    </Suspense>
  );
}

async function CurrentAccount({ variant }: { variant: "icon" | "menu" }) {
  const user = await getCurrentUser();
  const admin = user?.role === "admin" && <AdminPanelLink variant={variant} />;
  return variant === "icon" ? (
    <>
      {admin}
      <AccountLink signedIn={user !== null} variant={variant} />
    </>
  ) : (
    <>
      <AccountLink signedIn={user !== null} variant={variant} />
      {admin}
    </>
  );
}

async function CartCount() {
  return <CartLink count={await getCartCount()} />;
}

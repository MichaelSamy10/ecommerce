"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import type { Department } from "@/server/catalog";
import { Icon } from "@/components/ui/Icon";
import { SearchForm } from "./SearchForm";

type Props = {
  departments: Department[];
  /** language switch and cart, rendered on the server */
  end: ReactNode;
};

const iconButton =
  "flex h-11 w-11 items-center justify-center border-0 bg-transparent text-ink hover:text-accent";

/** Mobile header row (S-01): menu and search at the start, logo, language and cart at the end. */
export function MobileHeaderBar({ departments, end }: Props) {
  const t = useTranslations("header");
  const [searchOpen, setSearchOpen] = useState(false);
  const menuRef = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();

  // Close panels after navigating (routes stay mounted with Cache Components' <Activity>).
  const [shownPath, setShownPath] = useState(pathname);
  if (shownPath !== pathname) {
    setShownPath(pathname);
    setSearchOpen(false);
  }
  useEffect(() => {
    menuRef.current?.close();
  }, [pathname]);

  return (
    <div className="lg:hidden">
      <div className="flex items-center justify-between px-2 py-2">
        <div className="flex items-center">
          <button
            type="button"
            aria-label={t("menu")}
            aria-haspopup="dialog"
            onClick={() => menuRef.current?.showModal()}
            className={iconButton}
          >
            <Icon name="menu" />
          </button>
          <button
            type="button"
            aria-label={t("search")}
            aria-expanded={searchOpen}
            aria-controls="mobile-search"
            onClick={() => setSearchOpen((o) => !o)}
            className={iconButton}
          >
            <Icon name="search" />
          </button>
        </div>
        <Link href={routes.home} aria-label={t("home")} className="font-heading text-xl font-bold text-ink no-underline hover:text-ink">
          <span dir="ltr">Daily Wear</span>
        </Link>
        <div className="flex items-center text-sm">{end}</div>
      </div>

      {searchOpen && (
        <div id="mobile-search" className="border-t border-line px-4 py-3">
          <SearchForm variant="box" autoFocus />
        </div>
      )}

      <MenuDrawer ref={menuRef} departments={departments} />
    </div>
  );
}

function MenuDrawer({ ref, departments }: { ref: React.Ref<HTMLDialogElement>; departments: Department[] }) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const close = (e: React.MouseEvent) => (e.currentTarget.closest("dialog") as HTMLDialogElement | null)?.close();

  return (
    <dialog
      ref={ref}
      aria-label={t("header.categories")}
      onClick={(e) => {
        // Click on the backdrop closes the drawer.
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="m-0 h-dvh max-h-none w-[min(86vw,340px)] max-w-none bg-surface p-0 text-ink backdrop:bg-ink/40"
      style={{ insetInlineStart: 0, insetInlineEnd: "auto" }}
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-line px-2 py-2">
          <span className="ps-3 font-heading text-lg font-bold">
            <span dir="ltr">Daily Wear</span>
          </span>
          <button type="button" aria-label={t("header.closeMenu")} onClick={close} className={iconButton}>
            <Icon name="close" />
          </button>
        </div>

        <nav aria-label={t("header.categories")} className="flex-1 overflow-y-auto px-2 py-3">
          <ul className="flex flex-col">
            {departments.map((d) => (
              <li key={d.id}>
                <details className="group">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between rounded-control px-3 text-base font-semibold hover:bg-ground [&::-webkit-details-marker]:hidden">
                    {d.name[locale]}
                    <Icon name="chevronDown" size={18} className="transition-transform group-open:rotate-180" />
                  </summary>
                  <ul className="flex flex-col pb-2 ps-3">
                    <li>
                      <Link href={routes.department(d.slug)} onClick={close} className="flex min-h-11 items-center px-3 text-[15px] font-semibold">
                        {t("menu.shopAll", { department: d.name[locale] })}
                      </Link>
                    </li>
                    {d.children.map((c) => (
                      <li key={c.id}>
                        <Link
                          href={routes.category(d.slug, c.slug)}
                          onClick={close}
                          className="flex min-h-11 items-center px-3 text-[15px] text-ink no-underline hover:text-accent"
                        >
                          {c.name[locale]}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
            <li>
              <Link href={routes.newIn} onClick={close} className="flex min-h-12 items-center px-3 text-base font-semibold text-accent no-underline">
                {t("header.newIn")}
              </Link>
            </li>
          </ul>
        </nav>

        <div className="flex flex-col border-t border-line px-2 py-3">
          <Link href={routes.signIn} onClick={close} className="flex min-h-11 items-center gap-3 px-3 text-[15px] text-ink no-underline hover:text-accent">
            <Icon name="user" size={20} />
            {t("menu.signIn")}
          </Link>
          <Link href={routes.trackOrder} onClick={close} className="flex min-h-11 items-center gap-3 px-3 text-[15px] text-ink no-underline hover:text-accent">
            <Icon name="truck" size={20} />
            {t("menu.trackOrder")}
          </Link>
        </div>
      </div>
    </dialog>
  );
}

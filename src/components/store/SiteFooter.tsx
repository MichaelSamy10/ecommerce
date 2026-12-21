import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import { getDepartments } from "@/server/catalog";
import { getPublicStoreInfo } from "@/server/settings";

const badge = "rounded-md border border-night-line px-2.5 py-[5px] text-xs font-semibold";
const helpLink = "py-2.5 text-sm text-ground hover:text-white lg:py-1.5 lg:text-night-muted";

/**
 * Footer (S-01): track order, policies, store contact, social links and payment methods.
 * Mobile is one column (logo, links, contact, payments); desktop is four columns.
 */
export async function SiteFooter() {
  const [t, locale, departments, store] = await Promise.all([
    getTranslations("footer"),
    getLocale() as Promise<Locale>,
    getDepartments(),
    getPublicStoreInfo(),
  ]);
  const social = (["instagram", "facebook", "tiktok"] as const).filter((k) => store.social[k]);

  return (
    <footer className="bg-ink text-ground">
      <div className="mx-auto grid max-w-page gap-[18px] px-5 py-7 lg:grid-cols-4 lg:gap-8 lg:px-6 lg:py-12">
        {/* On mobile this wrapper dissolves so its children can be ordered around the links. */}
        <div className="contents lg:flex lg:flex-col lg:gap-2.5">
          <div className="order-1 font-heading text-lg font-bold lg:order-none lg:text-[22px]">
            <span dir="ltr">Daily Wear</span>
          </div>
          <div className="order-3 flex flex-col gap-2.5 text-sm text-night-muted lg:order-none">
            <span>
              {t("contactUs")}{" "}
              {store.phone ? (
                <a href={`tel:${store.phone}`} dir="ltr" className="text-night-muted hover:text-white">
                  {store.phone}
                </a>
              ) : (
                t("phonePlaceholder")
              )}
            </span>
            <span className="hidden lg:block">
              {store.email ? (
                <a href={`mailto:${store.email}`} dir="ltr" className="text-night-muted hover:text-white">
                  {store.email}
                </a>
              ) : (
                t("emailPlaceholder")
              )}
            </span>
            {social.length > 0 && (
              <ul aria-label={t("followUs")} className="flex gap-4">
                {social.map((k) => (
                  <li key={k}>
                    <a href={store.social[k]} rel="noopener" className="text-night-muted hover:text-white">
                      {t(`social.${k}`)}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <nav aria-label={t("shop")} className="hidden flex-col gap-1 lg:flex">
          <span className="mb-1.5 text-[15px] font-semibold">{t("shop")}</span>
          {departments.map((d) => (
            <Link key={d.id} href={routes.department(d.slug)} className="py-1.5 text-sm text-night-muted hover:text-white">
              {d.name[locale]}
            </Link>
          ))}
        </nav>

        <nav aria-label={t("help")} className="order-2 flex flex-col gap-1 lg:order-none">
          <span className="mb-1.5 hidden text-[15px] font-semibold lg:block">{t("help")}</span>
          <Link href={routes.trackOrder} className={helpLink}>
            {t("trackOrder")}
          </Link>
          <Link href={routes.returnsPolicy} className={helpLink}>
            {t("returnsPolicy")}
          </Link>
          <Link href={routes.privacyPolicy} className={helpLink}>
            {t("privacyPolicy")}
          </Link>
        </nav>

        <div className="order-4 flex flex-col gap-2.5 lg:order-none">
          <span className="hidden text-[15px] font-semibold lg:block">{t("paymentMethods")}</span>
          <ul aria-label={t("paymentMethods")} className="flex flex-wrap gap-2">
            {["Visa", "Mastercard", "Meeza"].map((b) => (
              <li key={b} className={badge} dir="ltr">
                {b}
              </li>
            ))}
            <li className={badge}>{t("cashOnDelivery")}</li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

import type { Metadata } from "next";
import { locale as localeParam } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import { alternates } from "@/lib/seo";
import { getBestSellers, getDepartments, getNewArrivals } from "@/server/catalog";
import { getPublicStoreInfo } from "@/server/settings";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Photo } from "@/components/ui/Photo";
import { ProductCard } from "@/components/store/ProductCard";
import { ProductRail } from "@/components/store/ProductRail";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await localeParam()) as Locale;
  const t = await getTranslations("meta");
  return {
    title: { absolute: t("homeTitle") },
    description: t("homeDescription"),
    alternates: alternates(locale, ""),
  };
}

const tileBg = ["bg-sand", "bg-sage", "bg-wheat"];
const h2 = "m-0 font-heading text-[19px] font-semibold lg:text-[28px]";

/** Home (S-02): hero, departments, New in, delivery and returns strip, Best sellers. */
export default async function HomePage() {
  const locale = (await localeParam()) as Locale;
  const [t, departments, newIn, bestSellers, store] = await Promise.all([
    getTranslations("home"),
    getDepartments(),
    getNewArrivals(12),
    getBestSellers(4),
    getPublicStoreInfo(),
  ]);

  const perks: { icon: IconName; title: string; text: string }[] = [
    { icon: "truck", title: t("deliveryTitle"), text: t("deliveryText") },
    { icon: "cash", title: t("paymentTitle"), text: t("paymentText") },
    { icon: "returns", title: t("returnsTitle", { days: store.returnWindowDays }), text: t("returnsText") },
  ];

  return (
    <>
      {/* Hero: image on top on mobile; text then image side by side on desktop */}
      <section className="flex flex-col lg:mx-auto lg:grid lg:max-w-page lg:grid-cols-2 lg:items-center lg:gap-10 lg:px-6 lg:py-10">
        <div className="flex flex-col gap-3 bg-surface px-5 pb-7 pt-6 lg:gap-[18px] lg:bg-transparent lg:px-0 lg:py-4">
          <span className="text-[13px] font-semibold text-accent lg:text-[15px]">{t("heroEyebrow")}</span>
          <h1 className="m-0 font-heading text-[30px] font-semibold leading-[1.3] lg:text-[52px] lg:leading-[1.25]">
            {t("heroTitle")}
          </h1>
          <p className="m-0 max-w-[460px] text-[15px] leading-[1.7] text-muted lg:text-lg lg:leading-[1.8] lg:text-ink-soft">
            <span className="lg:hidden">{t("heroTextShort")}</span>
            <span className="hidden lg:inline">{t("heroTextLong")}</span>
          </p>
          <div className="mt-1 flex flex-wrap gap-3 lg:mt-1.5">
            <Link
              href={routes.newIn}
              className="inline-flex h-12 items-center rounded-full bg-ink px-7 text-[15px] font-semibold text-white no-underline hover:bg-ink-soft hover:text-white lg:h-[52px] lg:px-8 lg:text-base"
            >
              {t("heroCta")}
            </Link>
            <Link
              href={routes.bestSellers}
              className="hidden h-[52px] items-center rounded-full border border-ink px-7 text-base font-semibold text-ink no-underline hover:bg-ink hover:text-white lg:inline-flex"
            >
              {t("heroSecondaryCta")}
            </Link>
          </div>
        </div>
        <div className="relative aspect-square bg-sand max-lg:order-first lg:aspect-[4/3] lg:overflow-hidden lg:rounded-3xl">
          <Photo
            src="/images/hero-rail.jpg"
            alt={t("heroAlt")}
            fill
            priority
            sizes="(min-width: 1024px) 616px, 100vw"
            className="object-cover"
          />
        </div>
      </section>

      <div className="lg:mx-auto lg:max-w-page lg:px-6">
        {/* Departments */}
        {departments.length > 0 && (
          <section className="flex flex-col gap-3.5 px-5 pb-2 pt-7 lg:gap-5 lg:px-0 lg:pb-10 lg:pt-6">
            <h2 className={h2}>{t("departments")}</h2>
            <ul className="grid grid-cols-3 gap-2.5 lg:gap-6">
              {departments.map((d, i) => (
                <li key={d.id}>
                  <Link
                    href={routes.department(d.slug)}
                    className="group flex flex-col gap-2 text-ink no-underline hover:text-accent"
                  >
                    <span className={`relative block aspect-[3/4] overflow-hidden rounded-[14px] lg:aspect-square lg:rounded-[20px] ${tileBg[i % 3]}`}>
                      {d.imageUrl && (
                        <Photo src={d.imageUrl} alt="" fill sizes="(min-width: 1024px) 400px, 33vw" className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]" />
                      )}
                    </span>
                    <span className="text-center text-[15px] font-semibold lg:text-start lg:font-heading lg:text-xl">
                      {d.name[locale]}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* New in (latest 12) */}
        {newIn.length > 0 && (
          <section className="flex flex-col gap-3.5 pb-2 pt-7 lg:gap-5 lg:pb-10 lg:pt-6">
            <SectionHeading title={t("newIn")} href={routes.newIn} linkText={t("viewAll")} />
            <ProductRail label={t("newIn")}>
              {newIn.map((p, i) => (
                <li key={p.id} className="w-[150px] flex-none snap-start lg:w-[calc((100%-72px)/4)]">
                  <ProductCard product={p} index={i} sizes="(min-width: 1024px) 300px, 150px" />
                </li>
              ))}
            </ProductRail>
          </section>
        )}

        {/* Delivery, payment and returns strip; on mobile it needs its own space below when Best sellers is hidden */}
        <section className="mx-5 mt-7 grid gap-3.5 rounded-card border border-line bg-surface p-[18px] max-lg:last:mb-7 lg:mx-0 lg:mb-12 lg:mt-2 lg:grid-cols-3 lg:gap-6 lg:rounded-3xl lg:p-7">
          {perks.map((p) => (
            <div key={p.icon} className="flex items-center gap-3 lg:gap-3.5">
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-control bg-accent-soft text-accent lg:h-12 lg:w-12 lg:rounded-[14px]">
                <Icon name={p.icon} size={22} />
              </span>
              <span className="flex flex-col">
                <span className="text-sm font-semibold lg:text-base">{p.title}</span>
                <span className="text-[13px] text-muted lg:text-sm" dir="auto">
                  {p.text}
                </span>
              </span>
            </div>
          ))}
        </section>

        {/* Best sellers (most units sold in 30 days); hidden when there are none */}
        {bestSellers.length > 0 && (
          <section className="flex flex-col gap-3.5 px-5 py-7 lg:gap-5 lg:px-0 lg:pb-14 lg:pt-0">
            <SectionHeading title={t("bestSellers")} href={routes.bestSellers} linkText={t("viewAll")} inset={false} />
            <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-6">
              {bestSellers.map((p, i) => (
                <li key={p.id}>
                  <ProductCard product={p} index={i} sizes="(min-width: 1024px) 300px, 50vw" />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}

function SectionHeading({
  title,
  href,
  linkText,
  inset = true,
}: {
  title: string;
  href: string;
  linkText: string;
  inset?: boolean;
}) {
  return (
    <div className={`flex items-baseline justify-between ${inset ? "px-5 lg:px-0" : ""}`}>
      <h2 className={h2}>{title}</h2>
      <Link href={href} className="text-sm font-semibold lg:text-[15px]">
        {linkText}
      </Link>
    </div>
  );
}

import type { Metadata } from "next";
import { locale as localeParam } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import { alternates } from "@/lib/seo";
import { getBestSellers } from "@/server/catalog";
import { ProductCollection } from "@/components/store/listing/ProductCollection";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await localeParam()) as Locale;
  const t = await getTranslations("collections");
  return {
    title: t("bestSellersTitle"),
    description: t("bestSellersIntro"),
    alternates: alternates(locale, routes.bestSellers),
  };
}

/** Best sellers: the most units sold in the last 30 days (FR-004). */
export default async function BestSellersPage() {
  const [t, products] = await Promise.all([getTranslations("collections"), getBestSellers(12)]);
  return (
    <ProductCollection
      title={t("bestSellersTitle")}
      intro={t("bestSellersIntro")}
      products={products}
      empty={
        <div className="flex flex-col items-start gap-4">
          <p className="m-0 text-[15px] text-muted">{t("bestSellersEmpty")}</p>
          <Link
            href={routes.newIn}
            className="inline-flex h-12 items-center rounded-full bg-ink px-7 text-[15px] font-semibold text-white no-underline hover:bg-ink-soft hover:text-white"
          >
            {t("shopNewIn")}
          </Link>
        </div>
      }
    />
  );
}

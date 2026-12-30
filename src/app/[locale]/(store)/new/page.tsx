import type { Metadata } from "next";
import { locale as localeParam } from "next/root-params";
import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import { alternates } from "@/lib/seo";
import { getNewArrivals } from "@/server/catalog";
import { ProductCollection } from "@/components/store/listing/ProductCollection";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await localeParam()) as Locale;
  const t = await getTranslations("collections");
  return { title: t("newInTitle"), description: t("newInIntro"), alternates: alternates(locale, routes.newIn) };
}

/** New in: the newest published products, newest first. */
export default async function NewInPage() {
  const [t, products] = await Promise.all([getTranslations("collections"), getNewArrivals(24)]);
  return (
    <ProductCollection
      title={t("newInTitle")}
      intro={t("newInIntro")}
      products={products}
      empty={<p className="m-0 text-[15px] text-muted">{t("newInEmpty")}</p>}
    />
  );
}

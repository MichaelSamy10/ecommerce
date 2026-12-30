import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { locale as localeParam } from "next/root-params";
import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { formatAmount } from "@/lib/money";
import { routes } from "@/lib/routes";
import { alternates, siteUrl } from "@/lib/seo";
import { getProduct, getPublishedProductSlugs, type ProductDetail } from "@/server/product";
import { getPublicStoreInfo } from "@/server/settings";
import { StatusPage } from "@/components/store/StatusPage";
import { Breadcrumb } from "@/components/store/listing/Breadcrumb";
import { ProductDetails, ProductHeader } from "@/components/store/product/ProductInfo";
import { ProductView } from "@/components/store/product/ProductView";

/** Prerender every published product; ones published later render on first visit. */
export async function generateStaticParams() {
  return (await getPublishedProductSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/p/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const locale = (await localeParam()) as Locale;
  const found = await getProduct(slug);
  if (!found) return {};
  const t = await getTranslations("productPage");
  if (found.kind === "unavailable") return { title: t("unavailableTitle"), robots: { index: false } };

  const p = found.product;
  const tm = await getTranslations("money");
  const name = p.name[locale];
  const image = p.images[0];
  return {
    title: name,
    description: t("metaDescription", { name, price: tm("amount", { amount: formatAmount(p.price) }) }),
    alternates: alternates(locale, routes.product(slug)),
    openGraph: {
      title: name,
      type: "website",
      images: image && !image.url.endsWith(".svg") ? [{ url: image.url, alt: image.alt[locale] }] : undefined,
    },
  };
}

/** Product page (S-05, J-04), e.g. /en/p/wide-sleeve-linen-dress. */
export default function ProductPage({ params }: PageProps<"/[locale]/p/[slug]">) {
  // The product is read inside <Suspense>: a product published later has no prerendered page,
  // and reading its address outside would break the shell that is re-rendered in the background.
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <Product params={params} />
    </Suspense>
  );
}

/** Grey blocks in the shape of the product page while it loads. */
function ProductSkeleton() {
  return (
    <div className="bg-surface">
      <div className="mx-auto grid max-w-page gap-6 pb-12 lg:grid-cols-2 lg:px-6 lg:pb-16 lg:pt-16">
        <div className="aspect-[4/5] animate-pulse bg-line/50" />
        <div className="space-y-4 px-4 lg:px-0">
          <div className="h-7 w-2/3 animate-pulse rounded bg-line/50" />
          <div className="h-5 w-1/4 animate-pulse rounded bg-line/50" />
          <div className="h-12 w-full animate-pulse rounded bg-line/50" />
        </div>
      </div>
    </div>
  );
}

async function Product({ params }: Pick<PageProps<"/[locale]/p/[slug]">, "params">) {
  const { slug } = await params;
  const locale = (await localeParam()) as Locale;
  const [found, store, t] = await Promise.all([getProduct(slug), getPublicStoreInfo(), getTranslations("productPage")]);
  if (!found) notFound();
  if (found.kind === "unavailable") {
    return <StatusPage code="404" title={t("unavailableTitle")} text={t("unavailableText")} />;
  }

  const p = found.product;
  const name = p.name[locale];
  const crumbs = [
    { label: p.department.name[locale], href: routes.department(p.department.slug) },
    ...(p.category
      ? [{ label: p.category.name[locale], href: routes.category(p.department.slug, p.category.slug) }]
      : []),
    { label: name },
  ];

  // White page, like the design (other pages sit on the warm ground colour).
  return (
    <div className="bg-surface">
      <div className="mx-auto max-w-page pb-12 lg:px-6 lg:pb-16 lg:pt-5">
        <div className="hidden pb-6 lg:block">
          <Breadcrumb items={crumbs} />
        </div>
        <ProductView
          product={{
            images: p.images.map((i) => ({ url: i.url, alt: i.alt[locale], colour: i.colour })),
            colours: p.colours.map((c) => ({ key: c.key, name: c.name[locale], hex: c.hex })),
            sizes: p.sizes,
            variants: p.variants,
            sizeChart: p.sizeChart,
          }}
          header={<ProductHeader name={name} price={p.price} compareAt={p.compareAtPrice} />}
          details={
            <ProductDetails
              description={p.description[locale]}
              materialCare={p.materialCare[locale]}
              returnDays={store.returnWindowDays}
              finalSale={p.isFinalSale}
            />
          }
        />
        <ProductJsonLd product={p} locale={locale} />
      </div>
    </div>
  );
}

/** Structured data so search engines can show price and stock (NFR-011). */
function ProductJsonLd({ product: p, locale }: { product: ProductDetail; locale: Locale }) {
  const inStock = p.variants.some((v) => v.available > 0);
  const url = new URL(`/${locale}${routes.product(p.slug)}`, siteUrl).toString();
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name[locale],
    description: p.description[locale],
    image: p.images.map((i) => new URL(i.url, siteUrl).toString()),
    url,
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "EGP",
      price: (p.price / 100).toFixed(2),
      availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };
  return (
    <script
      type="application/ld+json"
      // "<" is escaped so product text can never close the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

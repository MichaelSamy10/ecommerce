import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import type { ProductCardData } from "@/server/catalog";
import { LazyPhoto } from "@/components/ui/LazyPhoto";
import { Photo } from "@/components/ui/Photo";
import { Price } from "@/components/ui/Price";

const placeholders = ["bg-sand", "bg-sage", "bg-wheat"];

type Props = {
  product: ProductCardData;
  /** index in its row, used to vary the photo placeholder colour like the designs */
  index?: number;
  sizes: string;
  priority?: boolean;
};

/** Photo, name and price (S-02, S-03). Shows "Sale" or "Sold out" badges. */
export function ProductCard({ product, index = 0, sizes, priority = false }: Props) {
  const locale = useLocale() as Locale;
  const t = useTranslations("product");
  const name = product.name[locale];
  const CardPhoto = priority ? Photo : LazyPhoto;

  return (
    <Link
      href={routes.product(product.slug)}
      className="group relative flex flex-col gap-1.5 text-ink no-underline hover:text-ink lg:gap-2"
    >
      <div className={`relative aspect-[3/4] overflow-hidden rounded-[12px] lg:rounded-card ${placeholders[index % 3]}`}>
        {product.image && (
          <CardPhoto
            src={product.image.url}
            alt={product.image.alt[locale]}
            fill
            sizes={sizes}
            priority={priority}
            className={`object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04] ${product.soldOut ? "opacity-60" : ""}`}
          />
        )}
        {product.soldOut ? (
          <span className="absolute start-2.5 top-2.5 rounded-full bg-ink px-2.5 py-0.5 text-xs font-semibold text-white lg:start-3 lg:top-3 lg:text-[13px]">
            {t("soldOut")}
          </span>
        ) : product.compareAtPrice ? (
          <span className="absolute start-2.5 top-2.5 rounded-full bg-sale px-2.5 py-0.5 text-xs font-semibold text-white lg:start-3 lg:top-3 lg:text-[13px]">
            {t("sale")}
          </span>
        ) : null}
      </div>
      <span className={`text-sm leading-normal lg:text-base ${product.soldOut ? "text-muted" : ""}`}>{name}</span>
      {product.soldOut ? (
        <Price amount={product.price} className="text-sm text-muted lg:text-base" />
      ) : (
        <Price
          amount={product.price}
          compareAt={product.compareAtPrice}
          className="text-sm lg:text-base"
          compareClassName="text-[13px] lg:text-sm"
        />
      )}
    </Link>
  );
}

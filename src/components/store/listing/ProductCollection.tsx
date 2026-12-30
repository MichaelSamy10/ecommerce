import type { ReactNode } from "react";
import type { ProductCardData } from "@/server/catalog";
import { ProductCard } from "@/components/store/ProductCard";
import { Breadcrumb } from "./Breadcrumb";
import { productGrid } from "./layout";

/** A fixed list of products with a title (New in, Best sellers): no filters or sort. */
export function ProductCollection({
  title,
  intro,
  products,
  empty,
}: {
  title: string;
  intro: string;
  products: ProductCardData[];
  empty: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-page px-5 pb-12 lg:px-6">
      <div className="flex flex-col gap-2 pb-5 pt-4 lg:pb-8 lg:pt-8">
        <Breadcrumb items={[{ label: title }]} />
        <h1 className="m-0 mt-2 font-heading text-[26px] font-semibold lg:text-4xl">{title}</h1>
        <p className="m-0 text-[15px] leading-[1.7] text-muted">{intro}</p>
      </div>
      {products.length > 0 ? (
        <ul className={productGrid}>
          {products.map((p, i) => (
            <li key={p.id}>
              <ProductCard product={p} index={i} sizes="(min-width: 1024px) 300px, 50vw" />
            </li>
          ))}
        </ul>
      ) : (
        empty
      )}
    </div>
  );
}

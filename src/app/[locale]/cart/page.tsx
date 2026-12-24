import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { loadCart, readCartToken } from "@/server/cart";
import { CartTitle, CartView } from "@/components/store/cart/CartView";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("cartPage");
  return { title: t("metaTitle"), robots: { index: false, follow: true } };
}

/** Cart (S-07, J-05). It depends on this browser's cookie, so it streams in after the shell. */
export default function CartPage({ searchParams }: PageProps<"/[locale]/cart">) {
  return (
    <div className="mx-auto max-w-page px-4 pb-12 pt-4 lg:px-6 lg:pb-16 lg:pt-8">
      <Suspense fallback={<CartSkeleton />}>
        <Cart searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Cart({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // Prices and stock are checked again every time the cart opens (FR-011).
  const [cart, { notice }, t] = await Promise.all([
    loadCart(await readCartToken()),
    searchParams,
    getTranslations("cartNotice"),
  ]);
  return (
    <>
      {/* Sent back from Place order because stock ran out meanwhile (J-06). */}
      {notice === "stock" && cart.lines.length > 0 && (
        <p role="alert" className="m-0 mb-4 rounded-control bg-warn-soft px-4 py-3 text-sm font-semibold text-warn-ink">
          {t("stock")}
        </p>
      )}
      <CartView cart={cart} />
    </>
  );
}

function CartSkeleton() {
  return (
    <div aria-hidden="true">
      <CartTitle count={0} />
      <div className="flex flex-col gap-4 lg:flex-row lg:gap-10">
        <div className="flex flex-1 flex-col gap-3 lg:gap-4">
          {[0, 1].map((i) => (
            <div key={i} className="h-[140px] animate-pulse rounded-card bg-surface lg:h-[172px]" />
          ))}
        </div>
        <div className="h-[220px] animate-pulse rounded-card bg-surface lg:w-[380px]" />
      </div>
    </div>
  );
}

import { Suspense } from "react";
import type { Metadata } from "next";
import { locale as localeParam } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { canReturn } from "@/lib/returns";
import { routes } from "@/lib/routes";
import { getOrderByToken } from "@/server/orders";
import { ReturnForm } from "@/components/store/order/ReturnForm";
import { StatusPage } from "@/components/store/StatusPage";
import { Fresh } from "@/components/ui/Fresh";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("returnForm");
  return { title: t("title"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

/** Ask to return items of a delivered order (S-21, J-14): ?key=<the order's secret>. */
export default function ReturnPage({ searchParams }: PageProps<"/[locale]/order/return">) {
  return (
    <Suspense fallback={<div className="mx-auto h-[600px] max-w-[640px] animate-pulse" />}>
      <Return searchParams={searchParams} />
    </Suspense>
  );
}

async function Return({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { key } = await searchParams;
  const token = typeof key === "string" ? key : "";
  const locale = (await localeParam()) as Locale;
  const [order, t, tc] = await Promise.all([getOrderByToken(token), getTranslations("returnForm"), getTranslations("confirmation")]);
  if (!order) return <StatusPage code="404" title={tc("notFoundTitle")} text={tc("notFoundText")} />;
  // The order page says why it isn't possible (the window ended, final sale, nothing left).
  if (order.returnWindow?.state !== "open") return redirect({ href: routes.order(token), locale });

  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-4 px-4 pb-12 pt-6 lg:pb-16 lg:pt-10">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-heading text-2xl font-semibold lg:text-[28px]">{t("title")}</h1>
        <p className="m-0 text-sm text-muted">{t("intro", { number: order.number })}</p>
      </div>
      <Fresh>
      <ReturnForm
        token={token}
        card={order.paymentMethod === "card"}
        items={order.items.map((i) => ({
          id: i.id,
          label: tc("itemLine", { name: i.name[locale], colour: i.colour[locale], size: i.size }),
          image: i.image,
          price: i.unitPrice,
          max: canReturn(i),
          finalSale: i.finalSale,
        }))}
      />
      </Fresh>
    </div>
  );
}

import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/dates";
import { formatAmount } from "@/lib/money";
import { routes } from "@/lib/routes";
import { requireCustomer } from "@/server/account-page";
import { getOrdersOf } from "@/server/orders";
import { StatusChip } from "@/components/store/order/OrderParts";
import { Photo } from "@/components/ui/Photo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account");
  return { title: t("orders"), robots: { index: false, follow: false } };
}

/** My account → Orders (S-19, J-12). */
export default async function OrdersPage() {
  const t = await getTranslations("account");
  return (
    <>
      <h1 className="m-0 font-heading text-2xl font-semibold lg:text-[28px]">{t("orders")}</h1>
      <Suspense fallback={<div className="h-[240px] animate-pulse rounded-card bg-surface" />}>
        <Orders />
      </Suspense>
    </>
  );
}

async function Orders() {
  const { user, locale } = await requireCustomer(routes.orders);
  const [orders, t, tm] = await Promise.all([getOrdersOf(user.id), getTranslations("account"), getTranslations("money")]);
  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-card bg-surface p-5 lg:p-6">
        <p className="m-0 text-[15px]">{t("noOrders")}</p>
        <Link href={routes.home} className="inline-flex h-12 items-center rounded-control bg-ink px-6 text-[15px] font-semibold text-white no-underline hover:bg-ink-soft hover:text-white">
          {t("startShopping")}
        </Link>
      </div>
    );
  }
  return (
    <ul aria-label={t("orders")} className="m-0 flex list-none flex-col gap-3 p-0">
      {orders.map((o) => (
        <li key={o.number}>
          <Link href={routes.order(o.token)} className="flex flex-col gap-3 rounded-card border border-transparent bg-surface p-4 text-ink no-underline transition-colors duration-200 hover:border-accent hover:text-ink lg:p-5">
            <span className="flex items-center justify-between gap-3">
              <span className="text-[15px] font-semibold" dir="ltr">
                #{o.number}
              </span>
              <StatusChip status={o.status} />
            </span>
            <span className="flex gap-2">
              {o.photos.slice(0, 5).map((src, i) => (
                <Photo key={i} src={src} alt="" width={48} height={64} className="h-16 w-12 rounded-lg bg-sand object-cover" />
              ))}
            </span>
            <span className="flex justify-between gap-3 text-sm text-muted">
              <span>
                {formatDate(o.createdAt, locale)} · {t("itemCount", { count: o.count })}
              </span>
              <span className="font-semibold text-ink">{tm("amount", { amount: formatAmount(o.total) })}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

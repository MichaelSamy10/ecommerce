import { Suspense } from "react";
import type { Metadata } from "next";
import { createTranslator } from "next-intl";
import { getTranslations } from "next-intl/server";
import { formatDate } from "@/lib/dates";
import { formatAmount } from "@/lib/money";
import { routes } from "@/lib/routes";
import { getAdminOrder } from "@/server/admin/order-detail";
import { requireAdmin } from "@/server/admin/session";
import { orderAddressLines } from "@/server/orders";
import { getPublicStoreInfo } from "@/server/settings";
import { BackLink } from "@/components/admin/BackLink";
import { PrintButton } from "@/components/admin/PrintButton";
import { Empty } from "@/components/admin/Table";
import ar from "../../../../../../../../messages/ar.json";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.order");
  return { title: t("slip") };
}

/** The packing slip to print (FR-035). In Arabic whatever the panel's language: it's for the courier. */
export default function SlipPage({ params }: PageProps<"/[locale]/admin/orders/[number]/slip">) {
  return (
    <Suspense fallback={<div className="h-[600px] animate-pulse rounded-card bg-surface" />}>
      <Slip params={params} />
    </Suspense>
  );
}

async function Slip({ params }: { params: Promise<{ number: string }> }) {
  const { number: typed } = await params;
  const number = /^\d{1,9}$/.test(typed) ? Number(typed) : 0;
  await requireAdmin(number ? routes.admin.slip(number) : routes.admin.orders());
  const [found, ui, store] = await Promise.all([getAdminOrder(number), getTranslations("admin.order"), getPublicStoreInfo()]);
  if (!found) return <Empty>{ui("notFound")}</Empty>;
  const { order, codCollected } = found;
  const t = createTranslator({ locale: "ar", messages: ar, namespace: "admin.slip" });
  const tm = createTranslator({ locale: "ar", messages: ar, namespace: "money" });
  const due = order.paymentMethod === "cod" && !codCollected ? order.total : 0;
  const cell = "border border-field px-3 py-2 text-start";
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <BackLink href={routes.admin.order(order.number)}>
          <span dir="ltr">#{order.number}</span>
        </BackLink>
        <PrintButton>{ui("print")}</PrintButton>
      </div>
      <article lang="ar" dir="rtl" data-testid="slip" className="flex w-full max-w-[760px] flex-col gap-5 rounded-card bg-surface p-6 text-[15px] leading-relaxed print:max-w-none print:rounded-none print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-ink pb-4">
          <div>
            <strong className="font-heading text-xl" dir="ltr">
              Daily Wear
            </strong>
            {store.phone && (
              <p className="m-0">
                <span dir="ltr">{store.phone}</span>
              </p>
            )}
          </div>
          <div className="text-end">
            <h1 className="m-0 font-heading text-xl font-semibold">
              {t("title")} <span dir="ltr">#{order.number}</span>
            </h1>
            <p className="m-0">{formatDate(order.createdAt, "ar")}</p>
          </div>
        </header>
        <section>
          <h2 className="m-0 text-[13px] font-semibold text-muted">{t("to")}</h2>
          <p className="m-0 break-words text-base">
            <strong>{order.address.name}</strong> · <span dir="ltr">{order.address.mobile}</span>
            {orderAddressLines(order.address, "ar").map((line) => (
              <span key={line}>
                <br />
                {line}
              </span>
            ))}
          </p>
        </section>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              {[t("item"), t("colour"), t("size"), t("sku"), t("quantity")].map((h) => (
                <th key={h} scope="col" className={`${cell} bg-line-soft font-semibold`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {order.items.map((i) => (
              <tr key={i.id}>
                <td className={cell}>{i.name.ar}</td>
                <td className={cell}>{i.colour.ar}</td>
                <td className={cell}>{i.size}</td>
                <td className={cell}>
                  <span dir="ltr">{i.sku}</span>
                </td>
                <td className={cell}>{i.quantity}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="m-0 border border-ink p-4 text-lg font-semibold">
          {due > 0 ? t("collect", { amount: tm("amount", { amount: formatAmount(due) }) }) : t("paid")}
        </p>
        {order.trackingNumber && (
          <p className="m-0">
            {t("tracking")} <span dir="ltr">{order.trackingNumber}</span>
          </p>
        )}
      </article>
    </>
  );
}

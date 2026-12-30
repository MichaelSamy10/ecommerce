import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/dates";
import { formatAmount } from "@/lib/money";
import { routes } from "@/lib/routes";
import { getAdminReturn } from "@/server/admin/returns";
import { getAdminLocale, requireAdmin } from "@/server/admin/session";
import { BackLink } from "@/components/admin/BackLink";
import { PageHead } from "@/components/admin/PageHead";
import { ReturnChip } from "@/components/admin/returns/ReturnChip";
import { ReturnNextStep } from "@/components/admin/returns/ReturnNextStep";
import { lightButton } from "@/components/admin/styles";
import { Empty } from "@/components/admin/Table";
import { OrderCard } from "@/components/store/order/OrderParts";
import { Photo } from "@/components/ui/Photo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.returns");
  return { title: t("title") };
}

/** One return (S-33, J-21): its next step, items, the customer's request, and the refund. */
export default function ReturnPage({ params }: PageProps<"/[locale]/admin/returns/[id]">) {
  return (
    <Suspense fallback={<div className="h-[600px] animate-pulse rounded-card bg-surface" />}>
      <Return params={params} />
    </Suspense>
  );
}

async function Return({ params }: { params: Promise<{ id: string }> }) {
  const { id: typed } = await params;
  const id = /^\d{1,9}$/.test(typed) ? Number(typed) : 0;
  await requireAdmin(id ? routes.admin.return(id) : routes.admin.returns());
  const [r, t, tl, tr, tm, locale] = await Promise.all([
    getAdminReturn(id),
    getTranslations("admin.return"),
    getTranslations("admin.returns"),
    getTranslations("returnReasons"),
    getTranslations("money"),
    getAdminLocale(),
  ]);
  const back = <BackLink href={routes.admin.returns()}>{tl("title")}</BackLink>;
  if (!r) {
    return (
      <>
        {back}
        <Empty>{t("notFound")}</Empty>
      </>
    );
  }
  const money = (n: number) => tm("amount", { amount: formatAmount(n) });
  const method = tl(`method.${r.refundMethod}`);
  const card = r.refundMethod === "card";

  return (
    <>
      {back}
      <PageHead
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span>
              {t("title")} <span dir="ltr">R-{r.id}</span>
            </span>
            <ReturnChip status={r.status} />
          </span>
        }
        action={
          <Link href={routes.admin.order(r.order.number)} className={`${lightButton} no-underline hover:text-ink`}>
            {t("order", { number: r.order.number })}
          </Link>
        }
      />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-4">
          {(r.status === "requested" || r.status === "approved" || r.status === "received") && (
            <OrderCard id="next" title={t("next")}>
              <ReturnNextStep
                key={r.status}
                id={r.id}
                status={r.status}
                card={card}
                amount={money(r.amount)}
                method={method}
                items={r.items.map((i) => ({ id: i.id, label: `${i.name[locale]} · ${i.colour[locale]} · ${i.size}${i.quantity > 1 ? ` × ${i.quantity}` : ""}`, canRestock: i.canRestock }))}
                problem={r.cardRefund ?? (r.orderUnclear && card ? "orderUnclear" : null)}
                orderHref={routes.admin.order(r.order.number)}
              />
            </OrderCard>
          )}
          <OrderCard id="items" title={t("items")}>
            {r.items.map((i) => (
              <div key={i.id} className="flex items-center justify-between gap-4">
                <span className="flex min-w-0 items-center gap-3">
                  {i.image && <Photo src={i.image} alt="" width={48} height={64} className="h-16 w-12 flex-none rounded-lg bg-sand object-cover" />}
                  <span className="flex min-w-0 flex-col">
                    <span>
                      {i.name[locale]} · {i.colour[locale]} · {i.size}
                      {i.quantity > 1 && <> × {i.quantity}</>}
                    </span>
                    <span className="text-[13px] text-muted" dir="ltr">
                      {i.sku}
                    </span>
                    {i.restocked && <span className="text-[13px] font-semibold text-accent">{t("restocked")}</span>}
                  </span>
                </span>
                <span className="whitespace-nowrap">{money(i.unitPrice * i.quantity)}</span>
              </div>
            ))}
          </OrderCard>
          <OrderCard id="request" title={t("request")}>
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 [&_dd]:m-0 [&_dt]:text-muted">
              <dt>{t("requestedOn")}</dt>
              <dd>{formatDate(r.createdAt, locale, true)}</dd>
              <dt>{tl("reason")}</dt>
              <dd>{tr(r.reason)}</dd>
              {r.comment && (
                <>
                  <dt>{t("comment")}</dt>
                  <dd className="whitespace-pre-line break-words" dir="auto">
                    {r.comment}
                  </dd>
                </>
              )}
              {r.adminNote && (
                <>
                  <dt>{t("noteFromStore")}</dt>
                  <dd className="whitespace-pre-line break-words" dir="auto">
                    {r.adminNote}
                  </dd>
                </>
              )}
            </dl>
            {r.photos.length > 0 && (
              <>
                <h3 className="m-0 mt-1 text-[13px] font-semibold text-muted">{t("photos")}</h3>
                <ul className="m-0 flex list-none flex-wrap gap-2.5 p-0">
                  {r.photos.map((p, n) => (
                    <li key={p}>
                      <a href={`/api/media/${p}`} target="_blank" rel="noreferrer" className="block">
                        {/* eslint-disable-next-line @next/next/no-img-element -- private photos, never optimised or cached */}
                        <img src={`/api/media/${p}`} alt={t("photo", { n: n + 1 })} className="h-28 w-28 rounded-lg bg-sand object-cover" />
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </OrderCard>
        </div>
        <div className="flex flex-col gap-4">
          <OrderCard id="customer" title={t("customer")}>
            <p className="m-0 break-words leading-[1.7]">
              <strong className="font-semibold">{r.order.contactName}</strong>
              <br />
              <a href={`tel:${r.order.mobile}`} dir="ltr" className="inline-block font-semibold">
                {r.order.mobile}
              </a>
              <br />
              <a href={`mailto:${r.order.email}`} dir="ltr" className="inline-block break-all">
                {r.order.email}
              </a>
            </p>
          </OrderCard>
          <OrderCard id="refund" title={t("refund")}>
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 [&_dd]:m-0 [&_dd]:text-end [&_dt]:text-muted">
              <dt>{t("amount")}</dt>
              <dd className="font-semibold">{money(r.amount)}</dd>
              <dt>{t("method")}</dt>
              <dd>{method}</dd>
              {!card && (
                <>
                  <dt>{t("account")}</dt>
                  <dd dir="ltr" className="break-all font-semibold">
                    {r.refundAccount ?? t("accountGone")}
                  </dd>
                </>
              )}
              {r.refundReference && !card && (
                <>
                  <dt>{t("reference")}</dt>
                  <dd dir="ltr" className="break-all">
                    {r.refundReference}
                  </dd>
                </>
              )}
              {r.refundedAt && (
                <>
                  <dt>{t("refundedOn")}</dt>
                  <dd>{formatDate(r.refundedAt, locale, true)}</dd>
                </>
              )}
            </dl>
            <p className="m-0 text-[13px] text-muted">{t("amountHint")}</p>
          </OrderCard>
        </div>
      </div>
    </>
  );
}

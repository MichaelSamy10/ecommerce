import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { formatDate } from "@/lib/dates";
import { formatAmount } from "@/lib/money";
import { routes } from "@/lib/routes";
import { getAdminCustomer } from "@/server/admin/customers";
import { getAdminLocale, requireAdmin } from "@/server/admin/session";
import { BackLink } from "@/components/admin/BackLink";
import { OrdersTable } from "@/components/admin/OrdersTable";
import { PageHead } from "@/components/admin/PageHead";
import { Empty } from "@/components/admin/Table";
import { OrderCard } from "@/components/store/order/OrderParts";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.customer");
  return { title: t("title") };
}

/** One customer (S-34, J-23): contact details, addresses and every order, with links. */
export default function CustomerPage({ params }: PageProps<"/[locale]/admin/customers/[ref]">) {
  return (
    <Suspense fallback={<div className="h-[600px] animate-pulse rounded-card bg-surface" />}>
      <Customer params={params} />
    </Suspense>
  );
}

async function Customer({ params }: { params: Promise<{ ref: string }> }) {
  const { ref: typed } = await params;
  const ref = /^[0-9a-zA-Z-]{1,40}$/.test(typed) ? typed : "";
  await requireAdmin(ref ? routes.admin.customer(ref) : routes.admin.customers());
  const locale = await getAdminLocale();
  const [c, t, tl, tm] = await Promise.all([ref ? getAdminCustomer(ref, locale) : null, getTranslations("admin.customer"), getTranslations("admin.customers"), getTranslations("money")]);
  const back = <BackLink href={routes.admin.customers()}>{tl("title")}</BackLink>;
  if (!c) {
    return (
      <>
        {back}
        <Empty>{t("notFound")}</Empty>
      </>
    );
  }
  const account = c.kind === "account";

  return (
    <>
      {back}
      <PageHead
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span>{c.name}</span>
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${account ? "bg-accent-soft text-accent" : "bg-line-soft text-ink-soft"}`}>{t(account ? "account" : "guest")}</span>
          </span>
        }
      />
      {/* Contact first: the customer is usually on the phone. Then every order, full width. */}
      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        <OrderCard id="contact" title={t("contact")}>
          <p className="m-0 break-words leading-[1.7]">
            <strong className="font-semibold">{c.name}</strong>
            <br />
            <a href={`tel:${c.mobile}`} dir="ltr" className="inline-block font-semibold">
              {c.mobile}
            </a>
            <br />
            <a href={`mailto:${c.email}`} dir="ltr" className="inline-block break-all">
              {c.email}
            </a>
          </p>
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 [&_dd]:m-0 [&_dd]:text-end [&_dt]:text-muted">
            <dt>{t(account ? "since" : "firstOrder")}</dt>
            <dd>{formatDate(c.since, locale, true)}</dd>
            <dt>{t("language")}</dt>
            <dd>{t(`languages.${c.language}`)}</dd>
            {account && (
              <>
                <dt>{t("marketing")}</dt>
                <dd>{t(c.marketing ? "yes" : "no")}</dd>
              </>
            )}
          </dl>
        </OrderCard>
        <OrderCard id="summary" title={t("summary")}>
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 [&_dd]:m-0 [&_dd]:text-end [&_dt]:text-muted">
            <dt>{t("orderCount")}</dt>
            <dd>{c.orders.length}</dd>
            <dt>{t("spent")}</dt>
            <dd className="whitespace-nowrap font-semibold">{tm("amount", { amount: formatAmount(c.spent) })}</dd>
          </dl>
          <p className="m-0 text-[13px] text-muted">{t("spentHint")}</p>
        </OrderCard>
        <OrderCard id="addresses" title={t(account ? "savedAddresses" : "orderAddresses")}>
          {c.addresses.length === 0 && <p className="m-0 text-muted">{t("noAddresses")}</p>}
          {c.addresses.map((a, i) => (
            <p key={i} className="m-0 break-words leading-[1.7] text-ink-soft">
              {a.isDefault && <span className="me-2 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent">{t("default")}</span>}
              {a.name} · <span dir="ltr">{a.mobile}</span>
              {a.lines.map((line) => (
                <span key={line}>
                  <br />
                  {line}
                </span>
              ))}
            </p>
          ))}
        </OrderCard>
      </div>
      <section aria-labelledby="orders" className="flex flex-col gap-3">
        <h2 id="orders" className="m-0 text-lg font-semibold">
          {t("orders")}
        </h2>
        <OrdersTable orders={c.orders} locale={locale} empty={t("noOrders")} />
      </section>
    </>
  );
}

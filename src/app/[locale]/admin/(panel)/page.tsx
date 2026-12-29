import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getAdminLocale, requireAdmin } from "@/server/admin/session";
import { countToConfirm, countToShip, countReturnsToReview, countLowStock, latestOrders, salesSince } from "@/server/admin/dashboard";
import { cairoDayStart, cairoMonthStart } from "@/lib/dates";
import { formatAmount } from "@/lib/money";
import { routes } from "@/lib/routes";
import { OrdersTable } from "@/components/admin/OrdersTable";
import { PageHead } from "@/components/admin/PageHead";
import { Tile, TileFallback } from "@/components/admin/Tile";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.dashboard");
  return { title: t("title") };
}

/** Dashboard (S-27, FR-034): what needs doing, sales and the latest orders. */
export default async function DashboardPage() {
  const t = await getTranslations("admin.dashboard");
  return (
    <>
      <PageHead title={t("title")} />
      <Suspense fallback={<div className="h-[480px] animate-pulse rounded-card bg-surface" />}>
        <Dashboard />
      </Suspense>
    </>
  );
}

async function Dashboard() {
  await requireAdmin(routes.admin.home);
  const [t, tm, locale] = await Promise.all([getTranslations("admin.dashboard"), getTranslations("money"), getAdminLocale()]);
  const money = (n: number) => tm("amount", { amount: formatAmount(n) });
  const now = new Date();
  const tiles = [
    { label: t("toConfirm"), load: countToConfirm, href: routes.admin.orders("placed") },
    { label: t("toShip"), load: countToShip, href: routes.admin.orders("confirmed") },
    // A number only: the page to handle returns (J-21) isn't built.
    { label: t("returns"), load: countReturnsToReview },
    { label: t("lowStock"), load: countLowStock, href: routes.admin.lowStock },
    { label: t("salesToday"), load: () => salesSince(cairoDayStart(now)).then(money), wide: true },
    { label: t("salesMonth"), load: () => salesSince(cairoMonthStart(now)).then(money), wide: true },
  ];
  return (
    <>
      <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 lg:grid-cols-4" aria-label={t("counts")}>
        {tiles.map((tile) => (
          // Each loads by itself: one that fails doesn't take the others along (FR-034).
          <Suspense key={tile.label} fallback={<TileFallback label={tile.label} />}>
            <Tile {...tile} />
          </Suspense>
        ))}
      </ul>
      <section aria-labelledby="latest" className="flex flex-col gap-3">
        <h2 id="latest" className="m-0 font-heading text-lg font-semibold">
          {t("latest")}
        </h2>
        <Suspense fallback={<div className="h-[300px] animate-pulse rounded-card bg-surface" />}>
          <Latest locale={locale} empty={t("noOrders")} />
        </Suspense>
      </section>
    </>
  );
}

async function Latest({ locale, empty }: { locale: "ar" | "en"; empty: string }) {
  return <OrdersTable orders={await latestOrders()} locale={locale} empty={empty} />;
}

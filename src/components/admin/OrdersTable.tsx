import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatDate } from "@/lib/dates";
import { routes } from "@/lib/routes";
import type { AdminOrderRow } from "@/server/admin/orders";
import { StatusChip } from "@/components/store/order/OrderParts";
import { useFormatPrice } from "@/components/ui/Price";
import { Empty, Table } from "./Table";

/** Orders as a table (S-27, S-31): number, date, customer, governorate, payment, total, status. */
export function OrdersTable({ orders, locale, empty }: { orders: AdminOrderRow[]; locale: Locale; empty: string }) {
  const t = useTranslations("admin.orders");
  const money = useFormatPrice();
  if (orders.length === 0) return <Empty>{empty}</Empty>;
  return (
    <Table label={t("title")} head={[t("number"), t("date"), t("customer"), t("governorate"), t("payment"), t("total"), t("status")]}>
      {orders.map((o) => (
        <tr key={o.number}>
          <td>
            <Link href={routes.admin.order(o.number)} className="font-semibold">
              <span dir="ltr">#{o.number}</span>
            </Link>
          </td>
          <td className="whitespace-nowrap">{formatDate(o.date, locale, true)}</td>
          <td>{o.customer}</td>
          <td>{o.governorate[locale]}</td>
          <td>
            {t(o.paymentMethod)}
            <span className="block text-[13px] text-muted">{t(`paymentStatus.${o.paymentStatus as "paid"}`)}</span>
          </td>
          <td className="whitespace-nowrap">{money(o.total)}</td>
          <td>
            <StatusChip status={o.status} />
          </td>
        </tr>
      ))}
    </Table>
  );
}

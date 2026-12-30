import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatDate } from "@/lib/dates";
import { routes } from "@/lib/routes";
import type { AdminReturnRow } from "@/server/admin/returns";
import { useFormatPrice } from "@/components/ui/Price";
import { Empty, Table } from "../Table";
import { ReturnChip } from "./ReturnChip";

/** Returns as a table (S-33): number, date, order, customer, items, refund, reason, status. */
export function ReturnsTable({ rows, locale, empty }: { rows: AdminReturnRow[]; locale: Locale; empty: string }) {
  const t = useTranslations("admin.returns");
  const tr = useTranslations("returnReasons");
  const money = useFormatPrice();
  if (rows.length === 0) return <Empty>{empty}</Empty>;
  return (
    <Table label={t("title")} head={[t("number"), t("date"), t("order"), t("customer"), t("items"), t("refund"), t("reason"), t("status")]}>
      {rows.map((r) => (
        <tr key={r.id}>
          <td>
            <Link href={routes.admin.return(r.id)} className="font-semibold">
              <span dir="ltr">R-{r.id}</span>
            </Link>
          </td>
          <td className="whitespace-nowrap">{formatDate(r.date, locale, true)}</td>
          <td>
            <Link href={routes.admin.order(r.orderNumber)}>
              <span dir="ltr">#{r.orderNumber}</span>
            </Link>
          </td>
          <td>{r.customer}</td>
          <td className="whitespace-nowrap">{t("units", { count: r.units })}</td>
          <td className="whitespace-nowrap">
            {money(r.amount)}
            <span className="block text-[13px] text-muted">{t(`method.${r.refundMethod}`)}</span>
          </td>
          <td>{tr(r.reason)}</td>
          <td>
            <ReturnChip status={r.status} />
          </td>
        </tr>
      ))}
    </Table>
  );
}

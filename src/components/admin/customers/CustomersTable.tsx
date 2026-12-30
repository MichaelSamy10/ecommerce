import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatDate } from "@/lib/dates";
import { routes } from "@/lib/routes";
import type { AdminCustomerRow } from "@/server/admin/customers";
import { useFormatPrice } from "@/components/ui/Price";
import { Empty, Table } from "../Table";

/** Customers as a table (S-34): name, email, mobile, orders, spent, last order, account or guest. */
export function CustomersTable({ rows, locale, empty }: { rows: AdminCustomerRow[]; locale: Locale; empty: string }) {
  const t = useTranslations("admin.customers");
  const money = useFormatPrice();
  if (rows.length === 0) return <Empty>{empty}</Empty>;
  return (
    <Table label={t("title")} head={[t("name"), t("email"), t("mobile"), t("orders"), t("spent"), t("lastOrder"), t("type")]}>
      {rows.map((c) => (
        <tr key={c.ref}>
          <td>
            <Link href={routes.admin.customer(c.ref)} className="font-semibold">
              {c.name}
            </Link>
          </td>
          <td className="break-all" dir="ltr">
            {c.email}
          </td>
          <td className="whitespace-nowrap">
            <span dir="ltr">{c.mobile}</span>
          </td>
          <td>{c.orders}</td>
          <td className="whitespace-nowrap">{money(c.spent)}</td>
          <td className="whitespace-nowrap">{c.lastOrder ? formatDate(c.lastOrder, locale, true) : <span className="text-muted">{t("never")}</span>}</td>
          <td>
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${c.kind === "account" ? "bg-accent-soft text-accent" : "bg-line-soft text-ink-soft"}`}>{t(c.kind)}</span>
          </td>
        </tr>
      ))}
    </Table>
  );
}

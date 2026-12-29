import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/** Previous and next page of a long table. Nothing when there is only one page. */
export function Pager({ page, pages, path, query }: { page: number; pages: number; path: string; query: Record<string, string> }) {
  const t = useTranslations("admin");
  if (pages <= 1) return null;
  const to = (n: number) => ({ pathname: path, query: { ...query, page: String(n) } });
  const link = "inline-flex h-11 items-center rounded-control border border-field bg-surface px-4 text-sm font-semibold text-ink no-underline hover:border-ink";
  return (
    <nav aria-label={t("pages")} className="flex items-center gap-3 text-sm">
      {page > 1 && <Link href={to(page - 1)} className={link}>{t("previous")}</Link>}
      <span>{t("pageOf", { page, pages })}</span>
      {page < pages && <Link href={to(page + 1)} className={link}>{t("next")}</Link>}
    </nav>
  );
}

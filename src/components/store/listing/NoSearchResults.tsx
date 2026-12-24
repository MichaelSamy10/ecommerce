import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import type { Department } from "@/server/catalog";

/** Search found nothing (S-04): the term, spelling tips and links to the departments. */
export function NoSearchResults({ term, departments }: { term: string; departments: Department[] }) {
  const t = useTranslations("searchPage");
  const locale = useLocale() as Locale;
  return (
    <div className="flex flex-col gap-4 rounded-card bg-surface px-5 py-8 lg:px-10 lg:py-12">
      <h2 className="m-0 font-heading text-xl font-semibold lg:text-2xl">{t("noResultsTitle", { term })}</h2>
      <div className="flex flex-col gap-1.5 text-[15px] leading-[1.7] text-muted">
        <p className="m-0 font-semibold text-ink">{t("tipsTitle")}</p>
        <ul className="m-0 flex list-disc flex-col gap-1 ps-5">
          <li>{t("tipSpelling")}</li>
          <li>{t("tipFewerWords")}</li>
          <li>{t("tipOtherLanguage")}</li>
        </ul>
      </div>
      {departments.length > 0 && (
        <nav aria-label={t("browseTitle")} className="flex flex-col gap-3 pt-2">
          <p className="m-0 text-[15px] font-semibold">{t("browseTitle")}</p>
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {departments.map((d) => (
              <li key={d.id}>
                <Link
                  href={routes.department(d.slug)}
                  className="inline-flex h-11 items-center rounded-full border border-field bg-surface px-5 text-[15px] font-semibold text-ink no-underline hover:border-ink hover:text-ink"
                >
                  {d.name[locale]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

type Crumb = { label: string; href?: string };

/** Home / Women / Dresses (S-03). The last crumb is the current page. */
export function Breadcrumb({ items }: { items: Crumb[] }) {
  const t = useTranslations("listing");
  const all: Crumb[] = [{ label: t("home"), href: "/" }, ...items];
  return (
    <nav aria-label={t("breadcrumb")}>
      <ol className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0 text-[13px] text-muted lg:text-sm">
        {all.map((c, i) => {
          const last = i === all.length - 1;
          return (
            <li key={i} className="flex items-center gap-1.5">
              {i > 0 && <span aria-hidden="true">/</span>}
              {last || !c.href ? (
                <span aria-current={last ? "page" : undefined} className={last ? "text-ink" : ""}>
                  {c.label}
                </span>
              ) : (
                <Link href={c.href} className="text-muted hover:text-accent">
                  {c.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

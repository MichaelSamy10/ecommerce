"use client";

import { useTranslations } from "next-intl";
import { pageWindow } from "@/lib/listing";
import { Icon } from "@/components/ui/Icon";

type Props = {
  page: number;
  pageCount: number;
  /** link for a page, so pages also work without JavaScript and can be crawled */
  hrefFor: (page: number) => string;
  onSelect: (page: number) => void;
};

const box =
  "flex h-11 min-w-11 items-center justify-center rounded-control border font-semibold no-underline";
const idle = `${box} border-field bg-surface text-ink hover:border-ink hover:text-ink`;

/** Page links under the grid (S-03): Previous, 1 … 4 5 6 … 9, Next. Hidden for a single page. */
export function Pagination({ page, pageCount, hrefFor, onSelect }: Props) {
  const t = useTranslations("listing");
  if (pageCount <= 1) return null;

  const link = (target: number, className: string, children: React.ReactNode, label?: string) => (
    <a
      href={hrefFor(target)}
      aria-label={label}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        onSelect(target);
      }}
      className={className}
    >
      {children}
    </a>
  );

  return (
    <nav aria-label={t("pages")} className="flex flex-wrap items-center justify-center gap-2 py-7 lg:py-10">
      {page > 1 &&
        link(
          page - 1,
          `${idle} gap-1 px-3`,
          <>
            <Icon name="back" size={18} />
            {t("previous")}
          </>,
        )}
      {pageWindow(page, pageCount).map((p, i) =>
        p === null ? (
          <span key={`gap-${i}`} aria-hidden="true" className="px-1 text-muted">
            …
          </span>
        ) : p === page ? (
          <span key={p} aria-current="page" className={`${box} border-ink bg-ink text-white`}>
            <span className="sr-only">{t("pageN", { page: p })}</span>
            <span aria-hidden="true">{p}</span>
          </span>
        ) : (
          <span key={p}>{link(p, idle, p, t("pageN", { page: p }))}</span>
        ),
      )}
      {page < pageCount &&
        link(
          page + 1,
          `${idle} gap-1 px-4`,
          <>
            {t("next")}
            <Icon name="forward" size={18} />
          </>,
        )}
    </nav>
  );
}

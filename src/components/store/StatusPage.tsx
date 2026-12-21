import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { routes } from "@/lib/routes";
import { SearchForm } from "./SearchForm";

type Props = {
  code: "404" | "500";
  title: string;
  text: string;
  /** extra action shown first, e.g. Retry */
  action?: ReactNode;
  footnote?: string;
};

/** Not found and error page body (S-24): message, search box, Go to home, optional Retry. */
export function StatusPage({ code, title, text, action, footnote }: Props) {
  const t = useTranslations("errors");
  return (
    <section className="mx-auto flex max-w-[560px] flex-col items-center gap-4 px-5 py-14 text-center lg:py-24">
      <span className="font-heading text-5xl font-semibold text-line lg:text-7xl" aria-hidden="true">
        {code}
      </span>
      <h1 className="m-0 font-heading text-2xl font-semibold lg:text-[32px]">{title}</h1>
      <p className="m-0 text-[15px] leading-[1.7] text-muted">{text}</p>
      <SearchForm variant="box" className="mt-2 w-full text-start" />
      <div className="mt-2 flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:justify-center">
        {action}
        <Link
          href={routes.home}
          className={`inline-flex h-[52px] items-center justify-center rounded-control px-7 text-base font-semibold no-underline ${
            action
              ? "border border-field bg-surface text-ink hover:border-ink hover:text-ink"
              : "bg-ink text-white hover:bg-ink-soft hover:text-white"
          }`}
        >
          {t("goHome")}
        </Link>
      </div>
      {footnote && <p className="m-0 text-xs text-muted">{footnote}</p>}
    </section>
  );
}

import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { RetryButton } from "./RetryButton";

type Props = { label: string; load: () => Promise<number | string>; href?: string; /** two columns, for amounts */ wide?: boolean };

const box = "flex h-full flex-col gap-1 rounded-card bg-surface p-4 lg:p-5";

/** One number of the dashboard (S-27). If it can't be counted it says so, with its own Retry (FR-034). */
export async function Tile({ label, load, href, wide }: Props) {
  let value: number | string;
  try {
    value = await load();
  } catch (e) {
    console.error(`[admin] the "${label}" count failed`, e);
    const t = await getTranslations("admin.dashboard");
    return (
      <li className={wide ? "col-span-2" : ""}>
        <div className={box}>
          <span className="text-sm text-muted">{label}</span>
          <span className="text-sm font-semibold text-sale">{t("failed")}</span>
          <RetryButton />
        </div>
      </li>
    );
  }
  const content = (
    <>
      <span className="text-sm text-muted">{label}</span>
      <strong className="font-heading text-2xl font-semibold text-ink lg:text-[28px]">{value}</strong>
    </>
  );
  return (
    <li className={wide ? "col-span-2" : ""}>
      {href ? (
        <Link href={href} className={`${box} border border-transparent no-underline hover:border-accent`}>
          {content}
        </Link>
      ) : (
        <div className={box}>{content}</div>
      )}
    </li>
  );
}

export function TileFallback({ label }: { label: string }) {
  return (
    <li>
      <div className={box}>
        <span className="text-sm text-muted">{label}</span>
        <span className="h-9 w-16 animate-pulse rounded-lg bg-line-soft" />
      </div>
    </li>
  );
}

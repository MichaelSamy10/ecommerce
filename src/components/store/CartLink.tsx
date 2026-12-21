import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { routes } from "@/lib/routes";
import { Icon } from "@/components/ui/Icon";

/** Cart icon with item count (S-01). The count is hidden at 0. */
export function CartLink({ count }: { count: number }) {
  const t = useTranslations("header");
  return (
    <Link
      href={routes.cart}
      aria-label={count > 0 ? t("cartWithCount", { count }) : t("cart")}
      className="relative flex h-11 w-11 items-center justify-center text-ink hover:text-accent"
    >
      <Icon name="bag" />
      {count > 0 && (
        <span className="absolute end-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[11px] font-semibold text-white">
          {count}
        </span>
      )}
    </Link>
  );
}

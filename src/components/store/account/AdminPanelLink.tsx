import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routes } from "@/lib/routes";
import { Icon } from "@/components/ui/Icon";

/**
 * "Admin panel", shown in the store header only to a signed-in admin. Shoppers never get it, and
 * the panel itself still checks for an admin on every page (J-17).
 */
export async function AdminPanelLink({ variant }: { variant: "icon" | "menu" }) {
  const t = await getTranslations("header");
  return variant === "icon" ? (
    <Link
      href={routes.admin.home}
      className="me-1 flex h-9 items-center gap-1.5 rounded-full border border-field px-3 text-sm font-semibold text-ink no-underline hover:border-accent hover:text-accent"
    >
      <Icon name="dashboard" size={16} />
      {t("adminPanel")}
    </Link>
  ) : (
    <Link href={routes.admin.home} className="flex min-h-11 items-center gap-3 px-3 text-[15px] text-ink no-underline hover:text-accent">
      <Icon name="dashboard" size={20} />
      {t("adminPanel")}
    </Link>
  );
}

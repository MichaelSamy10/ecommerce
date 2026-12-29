import { getTranslations } from "next-intl/server";
import { AccountMenu } from "@/components/store/account/AccountMenu";

/** My account (S-17 to S-19): the menu and the page. Each page sends guests to Sign in itself. */
export default async function AccountLayout({ children }: LayoutProps<"/[locale]/account">) {
  const t = await getTranslations("account");
  return (
    <div className="mx-auto max-w-[1000px] px-4 pb-12 pt-6 lg:px-6 lg:pb-16 lg:pt-10">
      <p className="m-0 mb-4 font-heading text-lg font-semibold text-muted lg:mb-6">{t("title")}</p>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-10">
        <AccountMenu />
        <div className="flex min-w-0 flex-1 flex-col gap-4">{children}</div>
      </div>
    </div>
  );
}

"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { routes } from "@/lib/routes";
import { Icon } from "@/components/ui/Icon";

type Props = { signedIn: boolean; variant: "icon" | "menu" };

/**
 * The account icon and menu line (S-01). Customers go to their account. Guests go to Sign in, which
 * brings them back to this page afterwards. The page's address isn't known while it is prerendered:
 * until it is, Sign in brings them back to the home page.
 */
export function AccountLink(props: Props) {
  return (
    <Suspense fallback={<LinkTo {...props} pathname={routes.home} query="" />}>
      <WithQuery {...props} />
    </Suspense>
  );
}

function WithQuery(props: Props) {
  return <LinkTo {...props} pathname={usePathname()} query={useSearchParams().toString()} />;
}

function LinkTo({ signedIn, variant, pathname, query }: Props & { pathname: string; query: string }) {
  const t = useTranslations();
  const here = query ? `${pathname}?${query}` : pathname;
  // On the sign-in and sign-up pages themselves, keep where the shopper came from.
  const next = pathname === routes.signIn || pathname === routes.signUp ? (new URLSearchParams(query).get("next") ?? routes.home) : here;
  const href = signedIn ? routes.account : { pathname: routes.signIn, query: next === routes.home ? {} : { next } };

  return variant === "icon" ? (
    <Link
      href={href}
      aria-label={signedIn ? t("header.account") : t("header.signIn")}
      className="flex h-11 w-11 items-center justify-center text-ink hover:text-accent"
    >
      <Icon name="user" />
    </Link>
  ) : (
    <Link href={href} className="flex min-h-11 items-center gap-3 px-3 text-[15px] text-ink no-underline hover:text-accent">
      <Icon name="user" size={20} />
      {signedIn ? t("header.account") : t("header.signIn")}
    </Link>
  );
}

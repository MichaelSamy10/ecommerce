import "server-only";
import { locale as localeParam } from "next/root-params";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import { getCurrentUser, type CurrentUser } from "./session";

/** The customer, for a page of My account. Guests are sent to Sign in and come back to `path`. */
export async function requireCustomer(path: string): Promise<{ user: CurrentUser; locale: Locale }> {
  const locale = (await localeParam()) as Locale;
  const user = await getCurrentUser();
  if (!user) return redirect({ href: { pathname: routes.signIn, query: { next: path } }, locale });
  return { user, locale };
}

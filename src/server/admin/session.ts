import "server-only";
import { locale as localeParam } from "next/root-params";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import type { CurrentUser } from "../session";
import { getAdmin } from "./auth";

// For the panel's pages. Actions use `asAdmin` from ./auth: they can't read the language here.

export const getAdminLocale = async () => (await localeParam()) as Locale;

/** For every page of the panel. Anyone else is sent to the admin sign-in, then back to `path`. */
export async function requireAdmin(path: string): Promise<CurrentUser> {
  const admin = await getAdmin();
  if (!admin) return redirect({ href: { pathname: routes.admin.signIn, query: path === routes.admin.home ? {} : { next: path } }, locale: await getAdminLocale() });
  return admin;
}

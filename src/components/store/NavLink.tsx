"use client";

import type { ComponentProps } from "react";
import { Link, usePathname } from "@/i18n/navigation";

/**
 * A header link that shows when its page is open: accent colour and aria-current. A department
 * stays marked on its categories and products' pages below it, e.g. /c/women/dresses.
 */
export function NavLink({ href, className = "", ...rest }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const pathname = usePathname();
  const here = pathname === href || pathname.startsWith(`${href}/`);
  return <Link href={href} aria-current={here ? "page" : undefined} className={`${className} ${here ? "text-accent" : "text-ink hover:text-accent"}`} {...rest} />;
}

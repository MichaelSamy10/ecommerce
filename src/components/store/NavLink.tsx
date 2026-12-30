"use client";

import { Suspense, type ComponentProps } from "react";
import { Link, usePathname } from "@/i18n/navigation";

type Props = Omit<ComponentProps<typeof Link>, "href"> & { href: string };

const style = (className: string, here: boolean) => `${className} ${here ? "text-accent" : "text-ink hover:text-accent"}`;

/**
 * A header link that shows when its page is open: accent colour and aria-current. A department
 * stays marked on its categories and products' pages below it, e.g. /c/women/dresses.
 * The address isn't known while a page is prerendered, so it starts unmarked and marks itself after.
 */
export function NavLink({ href, className = "", ...rest }: Props) {
  return (
    <Suspense fallback={<Link href={href} className={style(className, false)} {...rest} />}>
      <MarkedLink href={href} className={className} {...rest} />
    </Suspense>
  );
}

function MarkedLink({ href, className = "", ...rest }: Props) {
  const pathname = usePathname();
  const here = pathname === href || pathname.startsWith(`${href}/`);
  return <Link href={href} aria-current={here ? "page" : undefined} className={style(className, here)} {...rest} />;
}

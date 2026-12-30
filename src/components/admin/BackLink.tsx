import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { Icon } from "@/components/ui/Icon";

/** "‹ Products" above a detail page. */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-9 items-center gap-1 self-start text-sm font-semibold no-underline print:hidden">
      <Icon name="back" size={18} />
      {children}
    </Link>
  );
}

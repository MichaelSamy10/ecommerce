import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AdminMenu } from "@/components/admin/AdminMenu";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: { default: t("title"), template: `%s | ${t("title")}` }, robots: { index: false, follow: false }, referrer: "same-origin" };
}

/**
 * The admin panel (S-27): the side menu and the page. The layout shows nothing private: each page
 * checks who is signed in itself (requireAdmin), as a layout isn't run again on every visit.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      {/* The menu marks the open page, known only at request time on pages like one product. */}
      <Suspense fallback={<div className="h-[176px] flex-none bg-surface lg:h-dvh lg:w-[232px] print:hidden" />}>
        <AdminMenu />
      </Suspense>
      <main id="main" className="flex min-w-0 flex-1 flex-col gap-5 p-4 lg:p-8">
        {children}
      </main>
    </div>
  );
}

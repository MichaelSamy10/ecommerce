"use client";

import { useEffect, useState } from "react";
import { useRouter as useNextRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Dialog } from "@/components/ui/Dialog";
import { lightButton, redButton } from "./styles";

/**
 * Asks "Discard changes?" before a page with unsaved changes is left: by a link in the page, or by
 * closing the tab or reloading, where the browser asks in its own words. Render what it returns.
 */
export function useUnsaved(dirty: boolean) {
  const t = useTranslations("admin.unsaved");
  const router = useNextRouter();
  const [leavingTo, setLeavingTo] = useState<string | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.origin !== location.origin || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      setLeavingTo(link.pathname + link.search);
    };
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    // On the window, before the link's own handler.
    window.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [dirty]);

  return (
    <Dialog open={leavingTo !== null} onClose={() => setLeavingTo(null)} title={t("title")}>
      <p className="m-0 text-[15px]">{t("text")}</p>
      <div className="flex flex-wrap gap-2.5">
        <button type="button" className={redButton} onClick={() => router.push(leavingTo!)}>
          {t("discard")}
        </button>
        <button type="button" className={lightButton} onClick={() => setLeavingTo(null)}>
          {t("stay")}
        </button>
      </div>
    </Dialog>
  );
}

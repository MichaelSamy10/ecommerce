"use client";

import { useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/Icon";

/**
 * Horizontal product row (S-02 "New in"). Swipe on touch; on desktop, previous/next buttons
 * scroll by one view. Direction follows the page, so "next" moves toward the inline end in
 * both LTR and RTL (NFR-008: carousels mirror).
 */
export function ProductRail({ label, children }: { label: string; children: ReactNode }) {
  const t = useTranslations("home");
  const ref = useRef<HTMLUListElement>(null);

  function scroll(step: 1 | -1) {
    const el = ref.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === "rtl";
    el.scrollBy({ left: step * (rtl ? -1 : 1) * el.clientWidth * 0.9, behavior: "smooth" });
  }

  const arrow =
    "hidden h-11 w-11 items-center justify-center rounded-full border border-field bg-surface text-ink hover:border-ink lg:flex";

  return (
    <div className="relative">
      <ul
        ref={ref}
        aria-label={label}
        className="scrollbar-none relative flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-1 lg:gap-6 lg:scroll-px-0 lg:px-0"
      >
        {children}
      </ul>
      <div className="mt-4 hidden justify-end gap-2 lg:flex">
        <button type="button" aria-label={t("previous")} onClick={() => scroll(-1)} className={arrow}>
          <Icon name="back" size={20} />
        </button>
        <button type="button" aria-label={t("next")} onClick={() => scroll(1)} className={arrow}>
          <Icon name="forward" size={20} />
        </button>
      </div>
    </div>
  );
}

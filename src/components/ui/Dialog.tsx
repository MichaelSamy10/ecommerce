"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "./Icon";

type Props = { open: boolean; onClose: () => void; title: string; children: ReactNode };

/** A modal window with a title and a close button. Escape or a tap outside closes it. */
export function Dialog({ open, onClose, title, children }: Props) {
  const t = useTranslations("dialog");
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (open && !el?.open) el?.showModal();
    if (!open && el?.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-24px)] max-w-[520px] rounded-card bg-surface p-0 text-ink backdrop:bg-ink/40"
    >
      {open && (
        <div className="flex flex-col gap-4 p-5 lg:p-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="m-0 font-heading text-xl font-semibold">{title}</h2>
            <button
              type="button"
              aria-label={t("close")}
              onClick={() => ref.current?.close()}
              className="-me-2 flex h-11 w-11 flex-none cursor-pointer items-center justify-center border-0 bg-transparent text-ink hover:text-accent"
            >
              <Icon name="close" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

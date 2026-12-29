import type { ReactNode } from "react";

/** The main button of a form. While sending it stays focusable, so the keyboard doesn't lose its place. */
export function SubmitButton({ busy, children, className = "" }: { busy: boolean; children: ReactNode; className?: string }) {
  return (
    <button
      type="submit"
      aria-disabled={busy}
      className={`h-[52px] cursor-pointer rounded-control border-0 bg-ink px-7 text-base font-semibold text-white hover:bg-ink-soft aria-disabled:cursor-wait aria-disabled:bg-ink-soft ${className}`}
    >
      {children}
    </button>
  );
}

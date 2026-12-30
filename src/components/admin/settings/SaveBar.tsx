"use client";

import { useTranslations } from "next-intl";
import { darkButton } from "../styles";

/** The Save button under a settings form, with what went wrong. */
export function SaveBar({ busy, problem }: { busy: boolean; problem: string | null }) {
  const t = useTranslations("admin.settings");
  return (
    <div className="flex flex-col items-start gap-3">
      <p role="alert" className="m-0 text-sm font-semibold text-sale empty:hidden">
        {problem}
      </p>
      <button type="submit" disabled={busy} className={darkButton}>
        {t("save")}
      </button>
    </div>
  );
}

/** A labelled on/off box with a hint under it. */
export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 flex-none accent-accent" />
      <span className="flex flex-col gap-0.5">
        <span className="text-[15px] font-semibold">{label}</span>
        {hint && <span className="text-sm text-muted">{hint}</span>}
      </span>
    </label>
  );
}

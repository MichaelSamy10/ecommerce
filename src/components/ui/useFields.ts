"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";

/**
 * A small form whose fields keep their own text (no React state), so what the browser fills in before
 * the page is ready is not lost. Errors are codes from `lib/`, shown under their field.
 */
export function useFields<F extends string>(names: readonly F[]) {
  const t = useTranslations("checkout.errors");
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Partial<Record<F, string>>>({});
  const input = (f: F) => formRef.current?.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(`[name="${f}"]`) ?? null;

  return {
    formRef,
    /** props for one field */
    field: (f: F) => ({
      name: f,
      onChange: () => setErrors((e) => (e[f] ? { ...e, [f]: undefined } : e)),
      error: errors[f] && t(errors[f] as "required"),
    }),
    values: () => Object.fromEntries(names.map((f) => [f, input(f)?.value ?? ""])) as Record<F, string>,
    /** shows the errors and goes to the first field that has one */
    show: (found: Partial<Record<F, string>>) => {
      setErrors(found);
      const first = names.find((f) => found[f]);
      if (first) input(first)?.focus();
    },
    /** Next keeps a page in memory, hidden, after leaving it: don't leave passwords there. */
    empty: (...fields: F[]) => fields.forEach((f) => {
      const el = input(f);
      if (el) el.value = "";
    }),
  };
}

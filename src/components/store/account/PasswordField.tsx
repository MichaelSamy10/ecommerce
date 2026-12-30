"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Field, type FieldProps } from "@/components/ui/Field";

/** A password with a Show / Hide button (S-13, S-14). */
export function PasswordField(props: Omit<FieldProps, "type" | "dir" | "className" | "end">) {
  const t = useTranslations("signUp");
  const [visible, setVisible] = useState(false);
  return (
    <Field
      {...props}
      type={visible ? "text" : "password"}
      dir="ltr"
      className="pe-20"
      end={
        <button
          type="button"
          aria-pressed={visible}
          aria-label={visible ? t("hidePassword") : t("showPassword")}
          onClick={() => setVisible((v) => !v)}
          className="absolute end-0 top-0 h-12 border-0 bg-transparent px-3.5 text-sm font-semibold text-accent hover:text-accent-hover"
        >
          {visible ? t("hide") : t("show")}
        </button>
      }
    />
  );
}

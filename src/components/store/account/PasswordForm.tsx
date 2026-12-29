"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { checkPasswordChange } from "@/lib/account";
import { changePassword } from "@/server/profile-actions";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { showToast } from "@/components/ui/Toast";
import { useFields } from "@/components/ui/useFields";
import { PasswordField } from "./PasswordField";

/** Change the password while signed in (S-17). Other browsers are signed out. */
export function PasswordForm() {
  const t = useTranslations("account");
  const tr = useTranslations("reset");
  const ts = useTranslations("signIn");
  const tu = useTranslations("signUp");
  const router = useRouter();
  const { formRef, field, values, show, empty } = useFields(["current", "password", "confirm"] as const);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    setProblem(null);
    const check = checkPasswordChange(values());
    if (!check.ok) return show(check.errors);
    show({});
    startSaving(async () => {
      try {
        const result = await changePassword(values());
        if (result.status === "invalid") show(result.errors);
        else if (result.status === "paused") setProblem(ts("paused", { minutes: result.minutes }));
        else if (result.status === "signedOut") router.refresh();
        else {
          empty("current", "password", "confirm");
          showToast(tr("changed"));
        }
      } catch {
        setProblem(t("failed"));
      }
    });
  }

  return (
    <form ref={formRef} method="post" onSubmit={onSubmit} noValidate className="flex flex-col gap-3.5 rounded-card bg-surface p-4 lg:p-6">
      <h2 className="m-0 font-heading text-lg font-semibold">{t("changePassword")}</h2>
      <PasswordField label={t("currentPassword")} autoComplete="current-password" {...field("current")} />
      <PasswordField label={tr("newPassword")} hint={tu("passwordRule")} autoComplete="new-password" {...field("password")} />
      <PasswordField label={tr("confirm")} autoComplete="new-password" {...field("confirm")} />
      <div role="alert" className="text-sm font-semibold text-sale empty:hidden">
        {problem}
      </div>
      <SubmitButton busy={saving} className="lg:self-start">
        {saving ? tr("saving") : t("changePassword")}
      </SubmitButton>
    </form>
  );
}

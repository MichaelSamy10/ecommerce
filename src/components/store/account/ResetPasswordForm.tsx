"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { checkNewPassword } from "@/lib/account";
import { routes } from "@/lib/routes";
import { resetPassword } from "@/server/account-actions";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { showToast } from "@/components/ui/Toast";
import { useFields } from "@/components/ui/useFields";
import { PasswordField } from "./PasswordField";

/** Choose a new password from the emailed link (S-16, J-10). Afterwards the shopper, or the admin, is signed in. */
export function ResetPasswordForm({ token }: { token: string }) {
  const t = useTranslations("reset");
  const ts = useTranslations("signUp");
  const router = useRouter();
  const { formRef, field, values, show, empty } = useFields(["password", "confirm"] as const);
  const [failed, setFailed] = useState(false);
  const [saving, startSaving] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    setFailed(false);
    const check = checkNewPassword(values());
    if (!check.ok) return show(check.errors);
    startSaving(async () => {
      try {
        const result = await resetPassword({ ...values(), token });
        if (result.status === "invalid") return show(result.errors);
        if (result.status === "expired") return router.refresh(); // the page says so
        empty("password", "confirm");
        showToast(t("changed"));
        router.replace(result.admin ? routes.admin.home : routes.account);
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    <form ref={formRef} method="post" onSubmit={onSubmit} noValidate className="flex flex-col gap-3.5 rounded-card bg-surface p-4 lg:p-6">
      <PasswordField label={t("newPassword")} hint={ts("passwordRule")} autoComplete="new-password" {...field("password")} />
      <PasswordField label={t("confirm")} autoComplete="new-password" {...field("confirm")} />
      <div role="alert" className="text-sm font-semibold text-sale empty:hidden">
        {failed ? t("failed") : null}
      </div>
      <SubmitButton busy={saving}>{saving ? t("saving") : t("save")}</SubmitButton>
    </form>
  );
}

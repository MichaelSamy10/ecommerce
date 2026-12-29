"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { checkEmail } from "@/lib/account";
import { routes } from "@/lib/routes";
import { askReset } from "@/server/account-actions";
import { Field } from "@/components/ui/Field";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { useFields } from "@/components/ui/useFields";

/** Ask for a reset link (S-15, J-10). The answer never tells whether the email has an account. */
export function ForgotPasswordForm() {
  const t = useTranslations("reset");
  const tc = useTranslations("checkout");
  const locale = useLocale();
  const { formRef, field, values, show } = useFields(["email"] as const);
  const [state, setState] = useState<"ready" | "sent" | "failed">("ready");
  const [sending, startSending] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    setState("ready");
    const check = checkEmail(values());
    if (!check.ok) return show(check.errors);
    startSending(async () => {
      try {
        const result = await askReset({ ...values(), locale });
        if (result.status === "invalid") show(result.errors);
        else setState("sent");
      } catch {
        setState("failed");
      }
    });
  }

  return (
    <form ref={formRef} method="post" onSubmit={onSubmit} noValidate className="flex flex-col gap-3.5 rounded-card bg-surface p-4 lg:p-6">
      <Field label={tc("email")} type="email" dir="ltr" placeholder="name@example.com" autoComplete="username" {...field("email")} />
      <div role="status" className="rounded-control bg-accent-soft p-3.5 text-sm leading-relaxed text-accent-hover empty:hidden">
        {state === "sent" ? (
          <>
            <strong className="block">{t("sent")}</strong>
            {t("sentHint")}
          </>
        ) : null}
      </div>
      <div role="alert" className="text-sm font-semibold text-sale empty:hidden">
        {state === "failed" ? t("failed") : null}
      </div>
      <SubmitButton busy={sending}>{sending ? t("sending") : state === "sent" ? t("sendAgain") : t("send")}</SubmitButton>
      <p className="m-0 text-center text-sm">
        <Link href={routes.signIn} className="font-semibold">
          {t("backToSignIn")}
        </Link>
      </p>
    </form>
  );
}

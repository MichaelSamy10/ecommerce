"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { checkSignIn, SIGN_IN_FIELDS } from "@/lib/account";
import { routes } from "@/lib/routes";
import { adminSignIn } from "@/server/account-actions";
import { PasswordField } from "@/components/store/account/PasswordField";
import { Field } from "@/components/ui/Field";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { useFields } from "@/components/ui/useFields";

/** Admin sign in (S-26, FR-027): the same rules and messages as the store's. */
export function AdminSignInForm({ destination, denied }: { destination: string; /** signed in to the store with an ordinary account */ denied: boolean }) {
  const t = useTranslations("admin.signIn");
  const ts = useTranslations("signIn");
  const tc = useTranslations("checkout");
  const tu = useTranslations("signUp");
  const router = useRouter();
  const { formRef, field, values, show, empty } = useFields(SIGN_IN_FIELDS);
  const [problem, setProblem] = useState<string | null>(null);
  const [sending, start] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    setProblem(null);
    const typed = values();
    const check = checkSignIn(typed);
    if (!check.ok) return show(check.errors);
    start(async () => {
      try {
        const result = await adminSignIn(typed);
        if (result.status === "signedIn") {
          empty("password");
          router.replace(destination);
        } else if (result.status === "invalid") show(result.errors);
        else setProblem(result.status === "paused" ? ts("paused", { minutes: result.minutes }) : ts("wrong"));
      } catch {
        setProblem(ts("failed"));
      }
    });
  }

  return (
    <form ref={formRef} method="post" onSubmit={onSubmit} noValidate className="flex flex-col gap-3.5 rounded-card bg-surface p-4 lg:p-6">
      {denied && <p className="m-0 rounded-control bg-warn-soft p-3.5 text-sm leading-relaxed text-warn-ink">{t("denied")}</p>}
      <Field label={tc("email")} type="email" dir="ltr" autoComplete="username" {...field("email")} />
      <PasswordField label={tu("password")} autoComplete="current-password" {...field("password")} />
      <Link href={routes.forgotPassword} className="flex min-h-11 items-center self-start text-sm font-semibold">
        {ts("forgot")}
      </Link>
      <div role="alert" className="text-sm font-semibold text-sale empty:hidden">
        {problem}
      </div>
      <SubmitButton busy={sending}>{sending ? ts("signingIn") : ts("submit")}</SubmitButton>
    </form>
  );
}

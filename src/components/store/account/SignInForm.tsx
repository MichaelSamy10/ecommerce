"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { checkSignIn, SIGN_IN_FIELDS } from "@/lib/account";
import { routes } from "@/lib/routes";
import { signIn } from "@/server/account-actions";
import { Field } from "@/components/ui/Field";
import { showToast } from "@/components/ui/Toast";
import { useFields } from "@/components/ui/useFields";
import { PasswordField } from "./PasswordField";

/**
 * Sign in (S-13, FR-018). Afterwards the shopper is back on the page they came from. A wrong email
 * and a wrong password give the same message.
 */
export function SignInForm({ destination }: { /** the page to open afterwards */ destination: string }) {
  const t = useTranslations("signIn");
  const tc = useTranslations("checkout");
  const tu = useTranslations("signUp");
  const router = useRouter();
  const { formRef, field, values, show, empty } = useFields(SIGN_IN_FIELDS);
  const [problem, setProblem] = useState<string | null>(null);
  const [sending, startSending] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    setProblem(null);
    const typed = values();
    const check = checkSignIn(typed);
    if (!check.ok) return show(check.errors);
    startSending(async () => {
      try {
        const result = await signIn(typed);
        if (result.status === "signedIn") {
          empty("password");
          showToast(result.merged ? t("merged") : t("welcome"));
          router.replace(destination);
        } else if (result.status === "invalid") show(result.errors);
        else setProblem(result.status === "paused" ? t("paused", { minutes: result.minutes }) : t("wrong"));
      } catch {
        setProblem(t("failed"));
      }
    });
  }

  return (
    // method="post" only matters if the button is pressed before the page is ready: the browser then
    // never puts the password in the address.
    <form ref={formRef} method="post" onSubmit={onSubmit} noValidate className="flex flex-col gap-3.5 rounded-card bg-surface p-4 lg:p-6">
      <Field label={tc("email")} type="email" dir="ltr" placeholder="name@example.com" autoComplete="username" {...field("email")} />
      <PasswordField label={tu("password")} autoComplete="current-password" {...field("password")} />
      <Link href={routes.forgotPassword} className="flex min-h-11 items-center self-start text-sm font-semibold">
        {t("forgot")}
      </Link>
      <div role="alert" className="text-sm font-semibold text-sale empty:hidden">
        {problem}
      </div>
      <button
        type="submit"
        aria-disabled={sending}
        className="h-[52px] cursor-pointer rounded-control border-0 bg-ink text-base font-semibold text-white hover:bg-ink-soft aria-disabled:cursor-wait aria-disabled:bg-ink-soft"
      >
        {sending ? t("signingIn") : t("submit")}
      </button>
      <p className="m-0 text-center text-sm text-muted">
        {t("newHere")}{" "}
        <Link href={{ pathname: routes.signUp, query: destination === routes.home ? {} : { next: destination } }} className="font-semibold">
          {t("createAccount")}
        </Link>
      </p>
    </form>
  );
}

"use client";

import { useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { checkSignUp, SIGN_UP_FIELDS, type SignUpErrors, type SignUpField } from "@/lib/account";
import { routes } from "@/lib/routes";
import { signUp } from "@/server/account-actions";
import { Field } from "@/components/ui/Field";
import { showToast } from "@/components/ui/Toast";

type Props = {
  /** from the guest order this started from (FR-037) */
  prefill: { name: string; email: string; mobile: string } | null;
  order: string | null;
  /** the page to open afterwards */
  destination: string;
};

/**
 * Create an account (S-14, FR-018). Fields are checked as you leave them and again on the server.
 * Afterwards the shopper is signed in and back on the page they came from, with a welcome message.
 */
export function SignUpForm({ prefill, order, destination }: Props) {
  const t = useTranslations("signUp");
  const tc = useTranslations("checkout");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<Record<SignUpField, string>>(() => ({ name: "", email: "", mobile: "", password: "", ...prefill }));
  const [marketing, setMarketing] = useState(false);
  const [visible, setVisible] = useState(false);
  const [touched, setTouched] = useState<Set<SignUpField>>(() => new Set());
  const [server, setServer] = useState<SignUpErrors>({});
  const [takenEmail, setTakenEmail] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, startSaving] = useTransition();

  const check = checkSignUp(values);
  const errors: SignUpErrors = check.ok ? {} : check.errors;

  const message = (f: SignUpField) => {
    const code = (touched.has(f) ? errors[f] : undefined) ?? server[f];
    if (code) return code === "password" ? t("passwordShort") : tc(`errors.${code}` as "errors.required");
    if (f === "email" && takenEmail !== null && takenEmail === values.email) {
      return (
        <>
          {t("emailTaken")}{" "}
          <Link href={{ pathname: routes.signIn, query: { next: destination } }}>{t("signIn")}</Link>
        </>
      );
    }
    return undefined;
  };

  const touch = (f: SignUpField) => setTouched((s) => (s.has(f) ? s : new Set(s).add(f)));
  const field = (f: SignUpField) => ({
    name: f,
    value: values[f],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = e.target.value;
      setValues((s) => ({ ...s, [f]: v }));
      setServer((s) => ({ ...s, [f]: undefined }));
    },
    // Leaving a field empty on the way past isn't a mistake yet; pressing Create account is.
    onBlur: () => values[f] && touch(f),
    error: message(f),
  });
  const focus = (f: SignUpField | undefined) => f && formRef.current?.querySelector<HTMLElement>(`[name="${f}"]`)?.focus();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    setFailed(false);
    setTouched(new Set(SIGN_UP_FIELDS));
    if (!check.ok) return focus(SIGN_UP_FIELDS.find((f) => errors[f]));
    startSaving(async () => {
      try {
        const result = await signUp({ ...values, marketing, locale, order });
        if (result.status === "created") {
          // Next keeps this page in memory, hidden, after leaving it: don't leave the password there.
          setTouched(new Set());
          setValues((v) => ({ ...v, password: "" }));
          showToast(t("welcome"));
          router.replace(destination);
        } else if (result.status === "taken") {
          setTakenEmail(values.email);
          focus("email");
        } else {
          setServer(result.errors);
          focus(SIGN_UP_FIELDS.find((f) => result.errors[f]));
        }
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    // method="post" only matters if the button is pressed before the page is ready: the browser then
    // never puts the password in the address.
    <form ref={formRef} method="post" onSubmit={onSubmit} noValidate className="flex flex-col gap-3.5 rounded-card bg-surface p-4 lg:p-6">
      <Field label={tc("name")} autoComplete="name" {...field("name")} />
      <Field label={tc("email")} type="email" dir="ltr" placeholder="name@example.com" autoComplete="email" {...field("email")} />
      <Field
        label={tc("mobile")}
        hint={tc("mobileHint")}
        type="tel"
        inputMode="tel"
        dir="ltr"
        placeholder="01xxxxxxxxx"
        autoComplete="tel-national"
        {...field("mobile")}
      />
      <Field
        label={t("password")}
        hint={t("passwordRule")}
        type={visible ? "text" : "password"}
        dir="ltr"
        autoComplete="new-password"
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
        {...field("password")}
      />
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
        <input
          type="checkbox"
          name="marketing"
          checked={marketing}
          onChange={(e) => setMarketing(e.target.checked)}
          className="h-5 w-5 flex-none accent-accent"
        />
        {t("marketing")}
      </label>
      <div role="alert" className="text-sm font-semibold text-sale empty:hidden">
        {failed ? t("failed") : null}
      </div>
      <button
        type="submit"
        aria-disabled={saving}
        className="h-[52px] cursor-pointer rounded-control border-0 bg-ink text-base font-semibold text-white hover:bg-ink-soft aria-disabled:cursor-wait aria-disabled:bg-ink-soft"
      >
        {saving ? t("creating") : t("submit")}
      </button>
      <p className="m-0 text-center text-sm text-muted">
        {t("haveAccount")} <Link href={{ pathname: routes.signIn, query: { next: destination } }} className="font-semibold">{t("signIn")}</Link>
      </p>
    </form>
  );
}

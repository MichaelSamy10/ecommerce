"use client";

import { useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { profileSchema } from "@/lib/account";
import { checkFields } from "@/lib/checkout";
import { saveProfile } from "@/server/profile-actions";
import { Field } from "@/components/ui/Field";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { showToast } from "@/components/ui/Toast";
import { useFields } from "@/components/ui/useFields";

type Props = { profile: { name: string; email: string; mobile: string; marketingOptIn: boolean } };

/** Name, mobile and marketing emails (S-17, FR-020). The email is the sign-in and can't be changed. */
export function ProfileForm({ profile }: Props) {
  const t = useTranslations("account");
  const tc = useTranslations("checkout");
  const router = useRouter();
  const { formRef, field, values, show } = useFields(["name", "mobile"] as const);
  const marketing = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState(false);
  const [saving, startSaving] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    setFailed(false);
    const check = checkFields(profileSchema, values());
    if (!check.ok) return show(check.errors);
    show({});
    startSaving(async () => {
      try {
        const result = await saveProfile({ ...values(), marketing: marketing.current?.checked });
        if (result.status === "invalid") show(result.errors);
        else if (result.status === "signedOut") router.refresh();
        else showToast(t("saved"));
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    <form ref={formRef} method="post" onSubmit={onSubmit} noValidate className="flex flex-col gap-3.5 rounded-card bg-surface p-4 lg:p-6">
      <Field label={tc("name")} autoComplete="name" defaultValue={profile.name} {...field("name")} />
      <Field label={tc("email")} hint={t("emailFixed")} type="email" dir="ltr" defaultValue={profile.email} readOnly className="bg-disabled text-muted" />
      <Field label={tc("mobile")} hint={tc("mobileHint")} type="tel" inputMode="tel" dir="ltr" autoComplete="tel-national" defaultValue={profile.mobile} {...field("mobile")} />
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
        <input ref={marketing} type="checkbox" name="marketing" defaultChecked={profile.marketingOptIn} className="h-5 w-5 flex-none accent-accent" />
        {t("marketing")}
      </label>
      <div role="alert" className="text-sm font-semibold text-sale empty:hidden">
        {failed ? t("failed") : null}
      </div>
      <SubmitButton busy={saving} className="lg:self-start">
        {saving ? tc("saving") : t("save")}
      </SubmitButton>
    </form>
  );
}

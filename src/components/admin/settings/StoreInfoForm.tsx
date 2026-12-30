"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { checkStoreInfo, type StoreInfoField, type StoreInfoInput } from "@/lib/settings-form";
import { saveStoreInfo } from "@/server/admin/settings-actions";
import { Field } from "@/components/ui/Field";
import { showToast } from "@/components/ui/Toast";
import { panel, panelTitle } from "../styles";
import { useAdminAction } from "../useAdminAction";
import { useUnsaved } from "../useUnsaved";
import { SaveBar } from "./SaveBar";

type Props = Omit<StoreInfoInput, "returnWindowDays"> & { returnWindowDays: number };

/** Store info tab (S-35): contact details for the footer and emails, social links, return window. */
export function StoreInfoForm(props: Props) {
  const t = useTranslations("admin.settings");
  const [form, setForm] = useState<StoreInfoInput>({ ...props, returnWindowDays: String(props.returnWindowDays) });
  const [errors, setErrors] = useState<Partial<Record<StoreInfoField, string>>>({});
  const [dirty, setDirty] = useState(false);
  const unsaved = useUnsaved(dirty);
  const { busy, problem, run } = useAdminAction();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const checked = checkStoreInfo(form);
    if (!checked.ok) return setErrors(checked.errors);
    run(
      () => saveStoreInfo(form),
      () => {
        setDirty(false);
        showToast(t("saved"));
      },
      (refused) => refused.errors && setErrors(refused.errors),
    );
  }

  const field = (k: StoreInfoField, extra: Partial<React.ComponentProps<typeof Field>> = {}) => (
    <Field
      label={t(k === "returnWindowDays" ? "returnWindow" : k)}
      name={k}
      value={form[k]}
      onChange={(e) => {
        setForm((f) => ({ ...f, [k]: e.target.value }));
        setErrors((all) => ({ ...all, [k]: undefined }));
        setDirty(true);
      }}
      error={errors[k] && t(`errors.${errors[k] as "phone"}`)}
      {...extra}
    />
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex max-w-[720px] flex-col gap-4">
      <section className={panel}>
        <h2 className={panelTitle}>{t("tabs.store")}</h2>
        <p className="m-0 text-sm text-muted">{t("contactIntro")}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("phone", { dir: "ltr", inputMode: "tel", autoComplete: "off", optionalLabel: t("optional") })}
          {field("email", { dir: "ltr", type: "email", autoComplete: "off", optionalLabel: t("optional") })}
          {field("addressEn", { dir: "ltr", optionalLabel: t("optional"), maxLength: 200 })}
          {field("addressAr", { dir: "rtl", optionalLabel: t("optional"), maxLength: 200 })}
        </div>
      </section>
      <section className={panel}>
        <h2 className={panelTitle}>{t("social")}</h2>
        <div className="grid gap-4">
          {(["instagram", "facebook", "tiktok"] as const).map((k) => (
            <div key={k}>{field(k, { dir: "ltr", type: "url", placeholder: "https://", hint: t("linkHint"), optionalLabel: t("optional") })}</div>
          ))}
        </div>
      </section>
      <section className={panel}>
        <div className="max-w-[280px]">{field("returnWindowDays", { dir: "ltr", inputMode: "numeric", hint: t("returnWindowHint") })}</div>
      </section>
      <SaveBar busy={busy} problem={Object.values(errors).some(Boolean) ? null : problem} />
      {unsaved}
    </form>
  );
}

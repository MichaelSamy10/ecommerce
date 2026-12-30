"use client";

import { useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { ADDRESS_FIELDS, addressSchema, checkFields } from "@/lib/checkout";
import { saveAddress } from "@/server/profile-actions";
import type { SavedAddress } from "@/server/addresses";
import type { Zone } from "@/server/checkout";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { showToast } from "@/components/ui/Toast";
import { useFields } from "@/components/ui/useFields";

type Props = {
  address: SavedAddress | null;
  zones: Zone[];
  customer: { name: string; mobile: string };
  /** the first address is always the default, so there is nothing to choose */
  first: boolean;
  onSaved: () => void;
};

/** Add or edit an address (S-18): the same fields and rules as checkout, without the email. */
export function AddressForm({ address, zones, customer, first, onSaved }: Props) {
  const t = useTranslations("addresses");
  const tc = useTranslations("checkout");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { formRef, field, values, show } = useFields(ADDRESS_FIELDS);
  const isDefault = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const start = address?.details ?? { ...customer, governorate: "", city: "", street: "", building: "", floor: "", apartment: "", notes: "" };

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    setProblem(null);
    const check = checkFields(addressSchema, values());
    if (!check.ok) return show(check.errors);
    show({});
    startSaving(async () => {
      try {
        const result = await saveAddress(address?.id ?? null, { ...values(), isDefault: isDefault.current?.checked });
        if (result.status === "invalid") show(result.errors);
        else if (result.status === "full") setProblem(t("full"));
        else if (result.status === "signedOut") router.refresh();
        else {
          showToast(t("saved"));
          onSaved();
        }
      } catch {
        setProblem(t("failed"));
      }
    });
  }

  const text = (f: (typeof ADDRESS_FIELDS)[number]) => ({ defaultValue: start[f], ...field(f) });
  return (
    <form ref={formRef} method="post" onSubmit={onSubmit} noValidate className="flex flex-col gap-3.5">
      <Field label={tc("name")} autoComplete="name" {...text("name")} />
      <Field label={tc("mobile")} hint={tc("mobileHint")} type="tel" inputMode="tel" dir="ltr" placeholder="01xxxxxxxxx" autoComplete="tel-national" {...text("mobile")} />
      <Select label={tc("governorate")} autoComplete="address-level1" {...text("governorate")}>
        <option value="" disabled>
          {tc("chooseGovernorate")}
        </option>
        {zones.map((z) => (
          <option key={z.code} value={z.code}>
            {z.active ? z.name[locale] : tc("notDelivered", { name: z.name[locale] })}
          </option>
        ))}
      </Select>
      <Field label={tc("city")} autoComplete="address-level2" {...text("city")} />
      <Field label={tc("street")} placeholder={tc("streetPlaceholder")} autoComplete="address-line1" {...text("street")} />
      <div className="grid grid-cols-3 gap-2.5">
        <Field label={tc("building")} {...text("building")} />
        <Field label={tc("floor")} optionalLabel={tc("optional")} inputMode="numeric" {...text("floor")} />
        <Field label={tc("apartment")} optionalLabel={tc("optional")} inputMode="numeric" {...text("apartment")} />
      </div>
      <Field label={tc("notes")} optionalLabel={tc("optional")} placeholder={tc("notesPlaceholder")} {...text("notes")} />
      {!first && !address?.isDefault && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <input ref={isDefault} type="checkbox" name="isDefault" className="h-5 w-5 flex-none accent-accent" />
          {t("makeDefault")}
        </label>
      )}
      <div role="alert" className="text-sm font-semibold text-sale empty:hidden">
        {problem}
      </div>
      <SubmitButton busy={saving}>{saving ? tc("saving") : t("save")}</SubmitButton>
    </form>
  );
}

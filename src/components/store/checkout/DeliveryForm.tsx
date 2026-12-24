"use client";

import { useActionState, useId, useRef, useState, type InputHTMLAttributes } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { checkDelivery, DELIVERY_FIELDS, type DeliveryDetails, type DeliveryField } from "@/lib/checkout";
import { routes } from "@/lib/routes";
import { saveDelivery } from "@/server/checkout-actions";
import type { Zone } from "@/server/checkout";
import { useFormatPrice } from "@/components/ui/Price";
import { SummaryBox, SummaryRow } from "./CheckoutParts";

type Props = {
  zones: Zone[];
  saved: DeliveryDetails | null;
  count: number;
  subtotal: number;
};

const empty = Object.fromEntries(DELIVERY_FIELDS.map((f) => [f, ""])) as Record<DeliveryField, string>;

/**
 * Delivery details (S-08, FR-012, FR-013). Fields are checked as you leave them; Continue looks
 * disabled until everything needed is valid, and pressing it anyway shows what's missing. The
 * server checks again before saving.
 */
export function DeliveryForm({ zones, saved, count, subtotal }: Props) {
  const t = useTranslations("checkout");
  const locale = useLocale() as Locale;
  const format = useFormatPrice();
  const [state, action, saving] = useActionState(saveDelivery, null);
  const [values, setValues] = useState<Record<DeliveryField, string>>(() => ({ ...empty, ...(saved ?? {}) }));
  const [touched, setTouched] = useState<Set<DeliveryField>>(() => new Set());
  const formRef = useRef<HTMLFormElement>(null);

  const zone = zones.find((z) => z.code === values.governorate);
  const check = checkDelivery(values);
  const clientErrors = check.ok ? {} : check.errors;
  if (zone && !zone.active) clientErrors.governorate = "noDelivery";
  const ready = check.ok && !!zone?.active;
  const errorFor = (f: DeliveryField) => {
    const code = touched.has(f) ? clientErrors[f] : undefined;
    return code ?? (state && state.values[f] === values[f] ? state.errors[f] : undefined);
  };

  const touch = (f: DeliveryField) => setTouched((s) => (s.has(f) ? s : new Set(s).add(f)));
  const field = (f: DeliveryField) => ({
    name: f,
    value: values[f],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const v = e.target.value;
      setValues((s) => ({ ...s, [f]: v }));
      if (f === "governorate") touch(f);
    },
    onBlur: () => touch(f),
    error: errorFor(f),
  });

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (ready) return;
    e.preventDefault();
    setTouched(new Set(DELIVERY_FIELDS));
    const first = DELIVERY_FIELDS.find((f) => clientErrors[f]);
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }

  return (
    <form ref={formRef} action={action} onSubmit={onSubmit} noValidate className="contents">
      <input type="hidden" name="locale" value={locale} />
      <div className="flex min-w-0 flex-1 flex-col gap-[18px] lg:max-w-[720px]">
        <div role="radiogroup" aria-label={t("howToContinue")} className="flex rounded-control bg-line-soft p-1">
          <span
            role="radio"
            aria-checked="true"
            className="flex h-10 flex-1 items-center justify-center rounded-[9px] bg-surface text-sm font-semibold shadow-sm"
          >
            {t("asGuest")}
          </span>
          <Link
            href={routes.signIn}
            className="flex h-10 flex-1 items-center justify-center rounded-[9px] text-sm font-semibold text-ink no-underline hover:text-accent"
          >
            {t("signIn")}
          </Link>
        </div>

        <div className="flex flex-col gap-3.5 rounded-card bg-surface p-4 lg:p-6">
          <Field label={t("name")} autoComplete="name" {...field("name")} />
          <Field
            label={t("mobile")}
            hint={t("mobileHint")}
            type="tel"
            inputMode="tel"
            dir="ltr"
            placeholder="01xxxxxxxxx"
            autoComplete="tel-national"
            {...field("mobile")}
          />
          <Field
            label={t("email")}
            hint={t("emailHint")}
            type="email"
            dir="ltr"
            placeholder="name@example.com"
            autoComplete="email"
            {...field("email")}
          />
          <SelectField label={t("governorate")} {...field("governorate")}>
            <option value="" disabled>
              {t("chooseGovernorate")}
            </option>
            {zones.map((z) => (
              <option key={z.code} value={z.code}>
                {z.active ? z.name[locale] : t("notDelivered", { name: z.name[locale] })}
              </option>
            ))}
          </SelectField>
          <Field label={t("city")} autoComplete="address-level2" {...field("city")} />
          <Field label={t("street")} placeholder={t("streetPlaceholder")} autoComplete="address-line1" {...field("street")} />
          <div className="grid grid-cols-3 gap-2.5">
            <Field label={t("building")} {...field("building")} />
            <Field label={t("floor")} optional inputMode="numeric" {...field("floor")} />
            <Field label={t("apartment")} optional inputMode="numeric" {...field("apartment")} />
          </div>
          <Field label={t("notes")} optional placeholder={t("notesPlaceholder")} {...field("notes")} />
        </div>
      </div>

      <SummaryBox
        rows={
          <>
            <SummaryRow label={t("subtotalCount", { count })} value={format(subtotal)} />
            <SummaryRow
              label={zone ? t("deliveryTo", { governorate: zone.name[locale] }) : t("delivery")}
              value={zone?.active ? format(zone.fee) : <span className="text-muted">{t("chooseForFee")}</span>}
            />
          </>
        }
        total={format(subtotal + (zone?.active ? zone.fee : 0))}
      >
        <div role="status" className="text-[13px] font-semibold text-sale empty:hidden">
          {state && !ready ? t("fixErrors") : null}
        </div>
        <button
          type="submit"
          aria-disabled={!ready || saving}
          className={`mt-1.5 h-[52px] rounded-control border-0 text-base font-semibold ${
            ready ? "cursor-pointer bg-ink text-white hover:bg-ink-soft" : "cursor-not-allowed bg-line text-disabled-ink"
          }`}
        >
          {saving ? t("saving") : t("continue")}
        </button>
      </SummaryBox>
    </form>
  );
}

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> & {
  name: DeliveryField;
  label: string;
  hint?: string;
  optional?: boolean;
  error?: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
};

const control = (error?: string) =>
  `h-12 w-full rounded-control border bg-surface px-3.5 text-[15px] text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 ${
    error ? "border-sale" : "border-field"
  }`;

function Field({ label, hint, optional, error, ...input }: FieldProps) {
  const t = useTranslations("checkout");
  const id = useId();
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label} {optional && <span className="font-normal text-muted">{t("optional")}</span>}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={described}
        aria-required={optional ? undefined : true}
        className={control(error)}
        {...input}
      />
      {hint && !error && (
        <span id={`${id}-hint`} className="text-[13px] text-muted">
          {hint}
        </span>
      )}
      {error && (
        <span id={`${id}-error`} className="text-[13px] font-semibold text-sale">
          {t(`errors.${error}` as "errors.required")}
        </span>
      )}
    </div>
  );
}

type SelectProps = {
  name: DeliveryField;
  label: string;
  value: string;
  error?: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  onBlur: () => void;
  children: React.ReactNode;
};

function SelectField({ label, error, children, ...select }: SelectProps) {
  const t = useTranslations("checkout");
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        aria-required
        autoComplete="address-level1"
        className={`${control(error)} cursor-pointer`}
        {...select}
      >
        {children}
      </select>
      {error && (
        <span id={`${id}-error`} role="alert" className="text-[13px] font-semibold text-sale">
          {t(`errors.${error}` as "errors.required")}
        </span>
      )}
    </div>
  );
}

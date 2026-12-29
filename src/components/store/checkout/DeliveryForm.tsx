"use client";

import { useActionState, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { ADDRESS_FIELDS, checkDelivery, DELIVERY_FIELDS, type AddressDetails, type DeliveryDetails, type DeliveryField } from "@/lib/checkout";
import { routes } from "@/lib/routes";
import { saveDelivery } from "@/server/checkout-actions";
import type { Zone } from "@/server/checkout";
import { Field as TextField, type FieldProps as TextFieldProps } from "@/components/ui/Field";
import { useFormatPrice } from "@/components/ui/Price";
import { Select } from "@/components/ui/Select";
import { SummaryBox, SummaryRow } from "./CheckoutParts";

type Props = {
  zones: Zone[];
  saved: DeliveryDetails | null;
  count: number;
  subtotal: number;
  /** null for guests: they get the "guest or sign in" choice */
  customer: { name: string; mobile: string; email: string } | null;
  /** a customer's saved addresses, the default first (FR-020) */
  addresses: { id: number; details: AddressDetails; lines: string[] }[];
};

const empty = Object.fromEntries(DELIVERY_FIELDS.map((f) => [f, ""])) as Record<DeliveryField, string>;

/**
 * Delivery details (S-08, FR-012, FR-013). Fields are checked as you leave them; Continue looks
 * disabled until everything needed is valid, and pressing it anyway shows what's missing. The
 * server checks again before saving.
 */
export function DeliveryForm({ zones, saved, count, subtotal, customer, addresses }: Props) {
  const t = useTranslations("checkout");
  const locale = useLocale() as Locale;
  const format = useFormatPrice();
  const [state, action, saving] = useActionState(saveDelivery, null);
  // What was typed for this cart; otherwise the customer's default address, or just their name.
  const [values, setValues] = useState<Record<DeliveryField, string>>(() => ({ ...empty, ...(saved ?? { ...customer, ...addresses[0]?.details }) }));
  // A saved address may be in a governorate that delivery was turned off for since: say so at once.
  const [touched, setTouched] = useState<Set<DeliveryField>>(() => new Set(values.governorate ? ["governorate"] : []));
  const picked = addresses.find((a) => ADDRESS_FIELDS.every((f) => a.details[f] === values[f]))?.id ?? null;
  const pick = (details: Partial<AddressDetails>) => {
    setValues((v) => ({ ...empty, email: v.email, ...details }));
    setTouched(new Set(details.governorate ? ["governorate"] : []));
  };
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
        {!customer && (
          <div role="radiogroup" aria-label={t("howToContinue")} className="flex rounded-control bg-line-soft p-1">
            <span
              role="radio"
              aria-checked="true"
              className="flex h-10 flex-1 items-center justify-center rounded-[9px] bg-surface text-sm font-semibold shadow-sm"
            >
              {t("asGuest")}
            </span>
            <Link
              href={{ pathname: routes.signIn, query: { next: routes.checkout } }}
              className="flex h-10 flex-1 items-center justify-center rounded-[9px] text-sm font-semibold text-ink no-underline hover:text-accent"
            >
              {t("signIn")}
            </Link>
          </div>
        )}

        {addresses.length > 0 && (
          <fieldset className="m-0 flex min-w-0 flex-col gap-2.5 rounded-card border-0 bg-surface p-4 lg:p-6">
            <legend className="float-start mb-1 w-full p-0 text-[15px] font-semibold">{t("savedAddresses")}</legend>
            {[...addresses, null].map((a) => (
              <label
                key={a?.id ?? "new"}
                className={`flex cursor-pointer items-start gap-3 rounded-control border p-3.5 text-sm ${picked === (a?.id ?? null) ? "border-accent bg-accent-soft" : "border-field"}`}
              >
                <input
                  type="radio"
                  name="savedAddress"
                  checked={picked === (a?.id ?? null)}
                  onChange={() => pick(a ? a.details : { name: customer?.name, mobile: customer?.mobile })}
                  className="mt-0.5 h-[18px] w-[18px] flex-none accent-accent"
                />
                {a ? (
                  <span className="min-w-0 leading-relaxed">
                    <strong className="font-semibold">{a.details.name}</strong> · <span dir="ltr">{a.details.mobile}</span>
                    <span className="block text-muted">{a.lines.join(t("lineSeparator"))}</span>
                  </span>
                ) : (
                  <span className="font-semibold">{t("otherAddress")}</span>
                )}
              </label>
            ))}
          </fieldset>
        )}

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

type FieldProps = Omit<TextFieldProps, "optionalLabel" | "error" | "name"> & { name: DeliveryField; optional?: boolean; error?: string };

function Field({ optional, error, ...field }: FieldProps) {
  const t = useTranslations("checkout");
  return <TextField optionalLabel={optional ? t("optional") : undefined} error={error && t(`errors.${error}` as "errors.required")} {...field} />;
}

function SelectField({ error, ...select }: Omit<React.ComponentProps<typeof Select>, "error"> & { error?: string }) {
  const t = useTranslations("checkout");
  return <Select autoComplete="address-level1" error={error && t(`errors.${error}` as "errors.required")} {...select} />;
}

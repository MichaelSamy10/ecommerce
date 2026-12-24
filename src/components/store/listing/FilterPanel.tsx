"use client";

import { useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { toggle, type ListingQuery } from "@/lib/listing";
import type { ListingFacets } from "@/server/listing";

type Props = {
  facets: ListingFacets;
  query: ListingQuery;
  onChange: (next: ListingQuery) => void;
};

const legend = "m-0 mb-3 p-0 text-[15px] font-semibold";
const section = "m-0 min-w-0 border-0 border-b border-line p-0 pb-5";

/**
 * Subcategory, size, colour and price filters (S-03, FR-005). Used in the desktop sidebar and
 * the mobile filter sheet; every change applies straight away.
 */
export function FilterPanel({ facets, query, onChange }: Props) {
  const t = useTranslations("listing");
  const locale = useLocale() as Locale;
  const id = useId();

  return (
    <div className="flex flex-col gap-5">
      {facets.subcategories.length > 1 && (
        <fieldset className={section}>
          <legend className={legend}>{t("subcategory")}</legend>
          <ul className="m-0 flex list-none flex-col p-0">
            {facets.subcategories.map((s) => (
              <li key={s.slug}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
                  <input
                    type="checkbox"
                    checked={query.subs.includes(s.slug)}
                    onChange={() => onChange(toggle(query, "subs", s.slug))}
                    className="h-5 w-5 accent-accent"
                  />
                  {s.name[locale]}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      {facets.sizes.length > 0 && (
        <div role="group" aria-labelledby={`${id}-size`} className={section}>
          <h3 id={`${id}-size`} className={legend}>
            {t("size")}
          </h3>
          <div className="flex flex-wrap gap-2">
            {facets.sizes.map((size) => {
              const on = query.sizes.includes(size);
              return (
                <button
                  key={size}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChange(toggle(query, "sizes", size))}
                  className={`h-11 min-w-11 rounded-control border px-3 text-sm font-semibold ${
                    on ? "border-ink bg-ink text-white" : "border-field bg-surface text-ink hover:border-ink"
                  }`}
                >
                  <span dir="ltr">{size}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {facets.colours.length > 0 && (
        <div role="group" aria-labelledby={`${id}-colour`} className={section}>
          <h3 id={`${id}-colour`} className={legend}>
            {t("colour")}
          </h3>
          <div className="flex flex-wrap gap-2">
            {facets.colours.map((c) => {
              const on = query.colours.includes(c.key);
              return (
                <button
                  key={c.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChange(toggle(query, "colours", c.key))}
                  className={`flex h-11 items-center gap-2 rounded-full border ps-1.5 pe-3.5 text-sm ${
                    on ? "border-accent bg-accent-soft font-semibold text-accent" : "border-field bg-surface text-ink hover:border-ink"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-7 w-7 rounded-full border border-ink/15"
                    style={{ backgroundColor: c.hex }}
                  />
                  {c.name[locale]}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {facets.price && (
        <PriceFilter
          // Start again from the URL whenever the price filter changes elsewhere (chip, Clear all).
          key={`${query.min}-${query.max}`}
          query={query}
          bounds={facets.price}
          onChange={onChange}
        />
      )}
    </div>
  );
}

function PriceFilter({
  query,
  bounds,
  onChange,
}: {
  query: ListingQuery;
  bounds: { min: number; max: number };
  onChange: (next: ListingQuery) => void;
}) {
  const t = useTranslations("listing");
  const id = useId();
  const [min, setMin] = useState(query.min?.toString() ?? "");
  const [max, setMax] = useState(query.max?.toString() ?? "");

  const toNumber = (v: string) => (/^\d{1,7}$/.test(v.trim()) ? Number(v.trim()) : null);
  const input =
    "h-11 w-full min-w-0 rounded-control border border-field bg-surface px-3 text-[15px] text-ink placeholder:text-muted";

  return (
    <form
      role="group"
      aria-labelledby={`${id}-price`}
      className="m-0 flex flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        let lo = toNumber(min);
        let hi = toNumber(max);
        if (lo !== null && hi !== null && lo > hi) [lo, hi] = [hi, lo];
        onChange({ ...query, min: lo, max: hi, page: 1 });
      }}
    >
      <h3 id={`${id}-price`} className={legend}>
        {t("price")}
      </h3>
      <div className="flex items-end gap-2">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-[13px] text-muted">
          {t("priceMin")}
          <input
            inputMode="numeric"
            pattern="[0-9]*"
            value={min}
            onChange={(e) => setMin(e.target.value)}
            placeholder={String(Math.floor(bounds.min / 100))}
            className={input}
            dir="ltr"
          />
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-[13px] text-muted">
          {t("priceMax")}
          <input
            inputMode="numeric"
            pattern="[0-9]*"
            value={max}
            onChange={(e) => setMax(e.target.value)}
            placeholder={String(Math.ceil(bounds.max / 100))}
            className={input}
            dir="ltr"
          />
        </label>
        <button
          type="submit"
          className="h-11 shrink-0 rounded-control border border-ink bg-surface px-4 text-sm font-semibold text-ink hover:bg-ink hover:text-white"
        >
          {t("apply")}
        </button>
      </div>
    </form>
  );
}

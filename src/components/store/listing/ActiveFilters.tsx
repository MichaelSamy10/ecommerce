"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { activeFilterCount, clearFilters, toggle, type ListingQuery } from "@/lib/listing";
import { formatAmount } from "@/lib/money";
import type { ListingFacets } from "@/server/listing";
import { Icon } from "@/components/ui/Icon";

type Props = {
  facets: ListingFacets;
  query: ListingQuery;
  onChange: (next: ListingQuery) => void;
};

/** One removable chip per active filter, plus Clear all (S-03). Hidden when nothing is filtered. */
export function ActiveFilters({ facets, query, onChange }: Props) {
  const t = useTranslations("listing");
  const locale = useLocale() as Locale;
  if (activeFilterCount(query) === 0) return null;

  const egp = (v: number) => formatAmount(v * 100);
  const chips: { key: string; label: string; next: ListingQuery }[] = [
    ...query.subs.map((slug) => ({
      key: `sub-${slug}`,
      label: facets.subcategories.find((s) => s.slug === slug)?.name[locale] ?? slug,
      next: toggle(query, "subs", slug),
    })),
    ...query.sizes.map((size) => ({
      key: `size-${size}`,
      label: t("chipSize", { value: size }),
      next: toggle(query, "sizes", size),
    })),
    ...query.colours.map((key) => ({
      key: `colour-${key}`,
      label: t("chipColour", { value: facets.colours.find((c) => c.key === key)?.name[locale] ?? key }),
      next: toggle(query, "colours", key),
    })),
  ];
  if (query.min !== null || query.max !== null) {
    chips.push({
      key: "price",
      label:
        query.min !== null && query.max !== null
          ? t("priceRange", { min: egp(query.min), max: egp(query.max) })
          : query.min !== null
            ? t("priceFrom", { min: egp(query.min) })
            : t("priceUpTo", { max: egp(query.max!) }),
      next: { ...query, min: null, max: null, page: 1 },
    });
  }

  return (
    <div role="group" aria-label={t("activeFilters")} className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          aria-label={t("removeFilter", { label: chip.label })}
          onClick={() => onChange(chip.next)}
          className="flex h-9 items-center gap-1.5 rounded-full border-0 bg-accent-soft px-3 text-[13px] font-semibold text-accent hover:bg-accent hover:text-white"
        >
          {chip.label}
          <Icon name="close" size={14} />
        </button>
      ))}
      <button
        type="button"
        onClick={() => onChange(clearFilters(query))}
        className="h-9 border-0 bg-transparent px-1.5 text-[13px] text-ink underline hover:text-accent"
      >
        {t("clearAll")}
      </button>
    </div>
  );
}

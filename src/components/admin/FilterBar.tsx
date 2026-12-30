"use client";

import { useId, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { controlClass } from "@/components/ui/Field";

type Filter = { name: string; label: string; value: string; options: { value: string; label: string }[] };
type Props = { search: { label: string; value: string }; filters?: Filter[]; dates?: { name: string; label: string; value: string }[]; /** kept as they are, e.g. the open tab */ keep?: Record<string, string> };

/** Search and filters above a table. They live in the address, so Back and links keep them. */
export function FilterBar({ search, filters = [], dates = [], keep = {} }: Props) {
  const t = useTranslations("admin");
  const router = useRouter();
  const pathname = usePathname();
  const ref = useRef<HTMLFormElement>(null);
  const id = useId();

  function apply() {
    const query = Object.fromEntries([...new FormData(ref.current!)].map(([k, v]) => [k, String(v).trim()] as const).filter(([, v]) => v));
    router.replace({ pathname, query });
  }

  return (
    <form
      ref={ref}
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
      className="flex flex-wrap items-end gap-3"
    >
      {Object.entries(keep).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <Labelled id={`${id}-q`} label={search.label} className="min-w-[220px] flex-1">
        <input id={`${id}-q`} key={search.value} type="search" name="q" defaultValue={search.value} autoComplete="off" className={controlClass()} />
      </Labelled>
      {filters.map((f) => (
        <Labelled key={f.name} id={`${id}-${f.name}`} label={f.label}>
          <select id={`${id}-${f.name}`} key={f.value} name={f.name} defaultValue={f.value} onChange={apply} className={`${controlClass()} cursor-pointer`}>
            {f.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Labelled>
      ))}
      {dates.map((d) => (
        <Labelled key={d.name} id={`${id}-${d.name}`} label={d.label}>
          <input id={`${id}-${d.name}`} key={d.value} type="date" name={d.name} defaultValue={d.value} onChange={apply} className={controlClass()} />
        </Labelled>
      ))}
      <button type="submit" className="h-12 rounded-control border border-field bg-surface px-5 text-[15px] font-semibold text-ink hover:border-ink">
        {t("search")}
      </button>
    </form>
  );
}

function Labelled({ id, label, className = "", children }: { id: string; label: string; className?: string; children: ReactNode }) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-[13px] font-semibold text-muted">
        {label}
      </label>
      {children}
    </div>
  );
}

"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import type { SizeChartData } from "@/server/product";
import { Icon } from "@/components/ui/Icon";

const KNOWN_COLUMNS = ["bust", "chest", "waist", "hips", "length", "inseam", "shoulder", "sleeve", "height"] as const;
type Column = (typeof KNOWN_COLUMNS)[number];
const isKnown = (c: string): c is Column => (KNOWN_COLUMNS as readonly string[]).includes(c);

/** "Size guide" link and the size chart it opens (S-06, FR-008). Measurements in cm. */
export function SizeGuide({ chart }: { chart: SizeChartData }) {
  const t = useTranslations("sizeGuide");
  const ref = useRef<HTMLDialogElement>(null);
  const columns = chart.columns.filter(isKnown);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => ref.current?.showModal()}
        className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-sm font-semibold text-accent hover:text-accent-hover lg:text-[15px]"
      >
        <Icon name="ruler" size={18} />
        {t("title")}
      </button>

      <dialog
        ref={ref}
        aria-labelledby="size-guide-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="m-auto max-h-[90dvh] w-[calc(100%-24px)] max-w-[560px] rounded-card bg-surface p-0 text-ink backdrop:bg-ink/40"
      >
        <div className="flex flex-col gap-4 p-5 lg:p-6">
          <div className="flex items-center justify-between gap-4">
            <h2 id="size-guide-title" className="m-0 font-heading text-xl font-semibold">
              {t("title")}
            </h2>
            <button
              type="button"
              aria-label={t("close")}
              onClick={() => ref.current?.close()}
              className="-me-2 flex h-11 w-11 cursor-pointer items-center justify-center border-0 bg-transparent text-ink hover:text-accent"
            >
              <Icon name="close" />
            </button>
          </div>

          <p className="m-0 text-sm text-muted">{t("unit")}</p>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-ground">
                  <th scope="col" className="px-3 py-2.5 text-start font-semibold">
                    {t("size")}
                  </th>
                  {columns.map((c) => (
                    <th key={c} scope="col" className="px-3 py-2.5 text-start font-semibold">
                      {t(`columns.${c}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {chart.rows.map((r) => (
                  <tr key={r.size} className="border-b border-line">
                    <th scope="row" className="px-3 py-2.5 text-start font-semibold" dir="ltr">
                      {r.size}
                    </th>
                    {chart.columns.map((c, i) =>
                      isKnown(c) ? (
                        <td key={c} className="px-3 py-2.5">
                          {r.values[i]}
                        </td>
                      ) : null,
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-2">
            <h3 className="m-0 text-[15px] font-semibold">{t("howToMeasure")}</h3>
            <ul className="m-0 flex list-disc flex-col gap-1.5 ps-5 text-sm leading-relaxed text-ink-soft">
              {columns.map((c) => (
                <li key={c}>{t(`tips.${c}`)}</li>
              ))}
              <li>{t("between")}</li>
            </ul>
          </div>
        </div>
      </dialog>
    </>
  );
}

"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { compareSizes } from "@/lib/listing";
import { variantKey, type ProductInput, type ProductInputColour } from "@/lib/product-form";
import { panel, panelTitle, textButton } from "@/components/admin/styles";
import { controlClass } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";

const PRESETS = { women: ["XS", "S", "M", "L", "XL"], men: ["S", "M", "L", "XL", "XXL"], kids: ["4Y", "6Y", "8Y", "10Y"] } as const;

type Props = {
  value: Pick<ProductInput, "colours" | "sizes" | "variants">;
  say: (field: string) => string | undefined;
  onColours: (colours: ProductInputColour[]) => void;
  onSizes: (sizes: string[]) => void;
  onVariant: (key: string, change: { sku?: string; stock?: string }) => void;
};

/** Colours, sizes, and one row for each colour and size with its SKU and stock (S-29, FR-028). */
export function VariantFields({ value: { colours, sizes, variants }, say, onColours, onSizes, onVariant }: Props) {
  const t = useTranslations("admin.editor");
  const [size, setSize] = useState("");
  const setColour = (key: string, change: Partial<ProductInputColour>) => onColours(colours.map((c) => (c.key === key ? { ...c, ...change } : c)));
  const addSizes = (more: readonly string[]) => onSizes([...new Set([...sizes, ...more])].sort(compareSizes));
  function addSize() {
    const s = size.trim().toUpperCase().slice(0, 12);
    if (s) addSizes([s]);
    setSize("");
  }
  const alert = (field: string) =>
    say(field) && (
      <span role="alert" className="text-[13px] font-semibold text-sale">
        {say(field)}
      </span>
    );

  return (
    <>
      <section className={panel} aria-labelledby="colours">
        <h2 id="colours" className={panelTitle}>
          {t("colours")}
        </h2>
        {colours.map((c, i) => (
          <div key={c.key} className="flex flex-col gap-1" role="group" aria-label={t("colourNumber", { number: i + 1 })}>
            <div className="flex flex-wrap items-center gap-2">
              <input type="color" aria-label={t("colourSwatch")} value={c.hex} onChange={(e) => setColour(c.key, { hex: e.target.value })} className="h-12 w-14 flex-none cursor-pointer rounded-control border border-field bg-surface p-1" />
              <input aria-label={t("colourEnglish")} placeholder={t("colourEnglish")} dir="ltr" maxLength={60} value={c.nameEn} onChange={(e) => setColour(c.key, { nameEn: e.target.value })} className={`${controlClass(say(`colour:${c.key}`))} min-w-[140px] flex-1`} />
              <input aria-label={t("colourArabic")} placeholder={t("colourArabic")} dir="rtl" maxLength={60} value={c.nameAr} onChange={(e) => setColour(c.key, { nameAr: e.target.value })} className={`${controlClass(say(`colour:${c.key}`))} min-w-[140px] flex-1`} />
              <button type="button" aria-label={t("removeColour", { name: c.nameEn || String(i + 1) })} onClick={() => onColours(colours.filter((x) => x.key !== c.key))} className="flex h-11 w-11 items-center justify-center border-0 bg-transparent text-ink hover:text-sale">
                <Icon name="close" size={18} />
              </button>
            </div>
            {alert(`colour:${c.key}`)}
          </div>
        ))}
        <button type="button" className={`${textButton} self-start`} onClick={() => onColours([...colours, { key: crypto.randomUUID(), nameEn: "", nameAr: "", hex: "#1c1b19" }])}>
          {t("addColour")}
        </button>
        {alert("colours")}
      </section>

      <section className={panel} aria-labelledby="sizes">
        <h2 id="sizes" className={panelTitle}>
          {t("sizes")}
        </h2>
        {sizes.length > 0 && (
          <ul aria-label={t("sizes")} className="m-0 flex list-none flex-wrap gap-2 p-0">
            {sizes.map((s) => (
              <li key={s} className="inline-flex h-10 items-center gap-1 rounded-full bg-accent-soft ps-4 pe-1 text-sm font-semibold text-accent">
                <span dir="ltr">{s}</span>
                <button type="button" aria-label={t("removeSize", { size: s })} onClick={() => onSizes(sizes.filter((x) => x !== s))} className="flex h-9 w-9 items-center justify-center border-0 bg-transparent text-accent hover:text-sale">
                  <Icon name="close" size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="flex gap-2">
            <input
              aria-label={t("newSize")}
              placeholder={t("newSize")}
              dir="ltr"
              maxLength={12}
              value={size}
              onChange={(e) => setSize(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault(); // Enter adds the size, it doesn't save the product
                addSize();
              }}
              className={`${controlClass()} w-32`}
            />
            <button type="button" onClick={addSize} className={textButton}>
              {t("addSize")}
            </button>
          </span>
          {(["women", "men", "kids"] as const).map((k) => (
            <button key={k} type="button" className={textButton} onClick={() => addSizes(PRESETS[k])}>
              {t(`preset.${k}`)}
            </button>
          ))}
        </div>
        {alert("sizes")}
      </section>

      {variants.length > 0 && (
        <section className={panel} aria-labelledby="variants">
          <h2 id="variants" className={panelTitle}>
            {t("variants")}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm [&_td]:py-1.5 [&_td]:pe-3 [&_td]:align-top [&_th]:pe-3 [&_th]:pb-2 [&_th]:text-start [&_th]:text-[13px] [&_th]:font-semibold [&_th]:text-muted">
              <thead>
                <tr>
                  <th scope="col">{t("colour")}</th>
                  <th scope="col">{t("size")}</th>
                  <th scope="col">{t("sku")}</th>
                  <th scope="col">{t("stock")}</th>
                </tr>
              </thead>
              <tbody>
                {variants.map((v) => {
                  const key = variantKey(v);
                  const c = colours.find((x) => x.key === v.colour)!;
                  const name = `${c.nameEn || c.nameAr || "–"} ${v.size}`;
                  return (
                    <tr key={key} data-testid="variant">
                      <td>
                        <span className="flex h-11 items-center gap-2 whitespace-nowrap">
                          <span className="h-4 w-4 flex-none rounded-full border border-field" style={{ backgroundColor: c.hex }} />
                          {c.nameEn || c.nameAr || "–"}
                        </span>
                      </td>
                      <td>
                        <span dir="ltr" className="flex h-11 items-center font-semibold">
                          {v.size}
                        </span>
                      </td>
                      <td className="min-w-[180px]">
                        <input aria-label={t("skuOf", { name })} dir="ltr" value={v.sku} onChange={(e) => onVariant(key, { sku: e.target.value })} aria-invalid={say(`sku:${key}`) ? true : undefined} className={`${controlClass(say(`sku:${key}`))} h-11 uppercase`} />
                        {alert(`sku:${key}`)}
                      </td>
                      <td className="w-[120px]">
                        <input aria-label={t("stockOf", { name })} dir="ltr" inputMode="numeric" value={v.stock} onChange={(e) => onVariant(key, { stock: e.target.value })} aria-invalid={say(`stock:${key}`) ? true : undefined} className={`${controlClass(say(`stock:${key}`))} h-11`} />
                        {alert(`stock:${key}`)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

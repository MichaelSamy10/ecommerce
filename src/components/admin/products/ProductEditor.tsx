"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { checkProduct, suggestSku, variantKey, type ProductErrors, type ProductInput } from "@/lib/product-form";
import { routes } from "@/lib/routes";
import { deleteDraft, saveProduct } from "@/server/admin/product-actions";
import type { EditableProduct, EditorOptions } from "@/server/admin/products";
import { BackLink } from "@/components/admin/BackLink";
import { PageHead } from "@/components/admin/PageHead";
import { darkButton, lightButton, panel, panelTitle, redButton, textButton } from "@/components/admin/styles";
import { useAdminAction } from "@/components/admin/useAdminAction";
import { useUnsaved } from "@/components/admin/useUnsaved";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { TextArea } from "@/components/ui/TextArea";
import { showToast } from "@/components/ui/Toast";
import { PhotoList, type EditorPhoto } from "./PhotoList";
import { VariantFields } from "./VariantFields";

const EMPTY: ProductInput = {
  nameEn: "", nameAr: "", descriptionEn: "", descriptionAr: "", materialCareEn: "", materialCareAr: "",
  categoryId: null, productType: null, price: "", compareAt: "", isFinalSale: false, photos: [], colours: [], sizes: [], variants: [],
};
const noop = () => () => {};

/** A row for every colour and size: known rows keep their SKU and stock, new ones get a suggestion. */
function withRows(input: ProductInput): ProductInput {
  const rows = input.colours.flatMap((c) =>
    input.sizes.map((size) => {
      const old = input.variants.find((v) => v.colour === c.key && v.size === size);
      return old ?? { id: null, colour: c.key, size, sku: suggestSku(input.nameEn, c.nameEn, size), stock: "0", stockBefore: null };
    }),
  );
  return { ...input, variants: rows };
}

/** Create or edit a product (S-29, FR-028). */
export function ProductEditor({ product, options }: { product: EditableProduct | null; options: EditorOptions }) {
  const t = useTranslations("admin.editor");
  const tp = useTranslations("admin.products");
  const te = useTranslations("admin.productErrors");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const start = product?.input ?? EMPTY;
  const [input, setInput] = useState<ProductInput>(start);
  const [photos, setPhotos] = useState<EditorPhoto[]>(() => start.photos.map((p) => ({ key: p.url, ...p })));
  const [errors, setErrors] = useState<ProductErrors>({});
  const [language, setLanguage] = useState<"en" | "ar">("en");
  const [dirty, setDirty] = useState(false);
  const [asking, setAsking] = useState(false);
  const { busy, problem, run, clear } = useAdminAction();
  const unsaved = useUnsaved(dirty);
  // Until the page is ready, what is typed would be lost.
  const ready = useSyncExternalStore(noop, () => true, () => false);

  // SKUs suggested by the editor follow the names until someone edits them.
  const [ownSkus, setOwnSkus] = useState<Set<string>>(() => new Set(start.variants.map(variantKey)));

  function change(next: Partial<ProductInput>, field?: string) {
    setDirty(true);
    if (field) setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== field)));
    setInput((i) => {
      const all = withRows({ ...i, ...next });
      return {
        ...all,
        variants: all.variants.map((v) => (ownSkus.has(variantKey(v)) ? v : { ...v, sku: suggestSku(all.nameEn, all.colours.find((c) => c.key === v.colour)?.nameEn ?? "", v.size) })),
      };
    });
  }
  const say = (field: string) => (errors[field] ? te(errors[field] as "required") : undefined);
  const text = (field: "nameEn" | "nameAr" | "descriptionEn" | "descriptionAr" | "materialCareEn" | "materialCareAr" | "price" | "compareAt") => ({
    value: input[field],
    error: say(field),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change({ [field]: e.target.value }, field),
  });

  function show(found: ProductErrors) {
    setErrors(found);
    const inTab = (l: "En" | "Ar") => ["name", "description", "materialCare"].some((f) => found[f + l]);
    if (inTab("En")) setLanguage("en");
    else if (inTab("Ar")) setLanguage("ar");
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')?.scrollIntoView({ block: "center" }));
  }

  function save(publish: boolean) {
    clear();
    if (photos.some((p) => p.state === "sending")) return show({ photos: "uploading" });
    // A photo that failed to upload is not part of the product; its message stays.
    const full = { ...input, photos: photos.flatMap((p) => (p.url ? [{ url: p.url, colour: p.colour }] : [])) };
    const checked = checkProduct(full, publish);
    if (!checked.ok) return show(checked.errors);
    show({});
    run(
      () => saveProduct({ id: product?.id ?? null, version: product?.version ?? null, publish }, full),
      () => {
        setDirty(false);
        showToast(tp(publish ? (product?.published ? "saved" : "publishedDone") : product?.published ? "unpublishedDone" : "draftSaved"));
        router.push(routes.admin.products);
      },
      (refused) => refused.errors && show(refused.errors),
    );
  }

  const published = product?.published ?? false;
  const wrong = Object.keys(errors).length;
  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save(published);
      }}
      className="flex flex-col gap-4"
    >
      <BackLink href={routes.admin.products}>{tp("back")}</BackLink>
      <PageHead title={product ? input[locale === "ar" ? "nameAr" : "nameEn"] || tp("edit") : tp("add")} action={<span className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${published ? "bg-accent-soft text-accent" : "bg-line-soft text-ink-soft"}`}>{tp(published ? "published" : "draft")}</span>} />
      <fieldset disabled={!ready} className="m-0 grid min-w-0 gap-4 border-0 p-0 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <section className={panel} aria-label={t("texts")}>
            <div role="tablist" aria-label={t("language")} className="flex gap-1 border-b border-line">
              {(["en", "ar"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  role="tab"
                  id={`tab-${l}`}
                  aria-selected={language === l}
                  aria-controls={`panel-${l}`}
                  onClick={() => setLanguage(l)}
                  className={`-mb-px h-11 border-0 border-b-2 bg-transparent px-4 text-[15px] font-semibold ${language === l ? "border-solid border-accent text-accent" : "border-solid border-transparent text-muted hover:text-ink"}`}
                >
                  {t(l === "en" ? "english" : "arabic")}
                </button>
              ))}
            </div>
            {(["en", "ar"] as const).map((l) => {
              const s = l === "en" ? "En" : "Ar";
              const dir = l === "en" ? "ltr" : "rtl";
              return (
                <div key={l} role="tabpanel" id={`panel-${l}`} aria-labelledby={`tab-${l}`} hidden={language !== l} className={language === l ? "flex flex-col gap-3.5" : "hidden"}>
                  <Field label={t(`name${s}`)} dir={dir} lang={l} maxLength={120} {...text(`name${s}`)} />
                  <TextArea label={t(`description${s}`)} optionalLabel={t("optional")} rows={4} dir={dir} lang={l} {...text(`description${s}`)} />
                  <TextArea label={t(`materialCare${s}`)} optionalLabel={t("optional")} rows={2} dir={dir} lang={l} {...text(`materialCare${s}`)} />
                </div>
              );
            })}
          </section>

          <VariantFields
            value={input}
            say={say}
            onColours={(colours) => {
              setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith("colour"))));
              setPhotos((all) => all.map((p) => (p.colour && !colours.some((c) => c.key === p.colour) ? { ...p, colour: null } : p)));
              change({ colours });
            }}
            onSizes={(sizes) => change({ sizes }, "sizes")}
            onVariant={(key, next) => {
              if (next.sku !== undefined) setOwnSkus((o) => new Set(o).add(key));
              setDirty(true);
              setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== `${next.sku === undefined ? "stock" : "sku"}:${key}`)));
              setInput((i) => ({ ...i, variants: i.variants.map((v) => (variantKey(v) === key ? { ...v, ...next } : v)) }));
            }}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <section className={panel} aria-labelledby="photos">
            <h2 id="photos" className={panelTitle}>
              {t("photos")}
            </h2>
            <PhotoList
              photos={photos}
              colours={input.colours}
              error={say("photos")}
              onChange={(next) => {
                setDirty(true);
                setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== "photos")));
                setPhotos(next);
              }}
            />
          </section>
          <section className={panel} aria-label={t("details")}>
            <Select label={t("category")} value={input.categoryId ?? ""} error={say("category")} onChange={(e) => change({ categoryId: Number(e.target.value) || null }, "category")}>
              <option value="" disabled>
                {t("choose")}
              </option>
              {options.categories.map((d) => (
                <optgroup key={d.id} label={d.name[locale]}>
                  {(d.children.length ? d.children : [d]).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name[locale]}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("price")} dir="ltr" inputMode="decimal" {...text("price")} />
              <Field label={t("compareAt")} optionalLabel={t("optional")} dir="ltr" inputMode="decimal" {...text("compareAt")} />
            </div>
            <p className="-mt-2 mb-0 text-[13px] text-muted">{t("compareHint")}</p>
            <Select label={t("sizeGuide")} aria-required={false} value={input.productType ?? ""} onChange={(e) => change({ productType: e.target.value || null })}>
              <option value="">{t("noSizeGuide")}</option>
              {options.productTypes.map((p) => (
                <option key={p} value={p}>
                  {t.has(`types.${p}` as "types.women-dresses") ? t(`types.${p}` as "types.women-dresses") : p}
                </option>
              ))}
            </Select>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
              <input type="checkbox" checked={input.isFinalSale} onChange={(e) => change({ isFinalSale: e.target.checked })} className="h-5 w-5 flex-none accent-accent" />
              {t("finalSale")}
            </label>
          </section>
        </div>
      </fieldset>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-2.5 border-t border-line bg-surface px-4 py-3 lg:-mx-8 lg:px-8">
        {published ? (
          <>
            <button type="submit" disabled={busy || !ready} className={darkButton}>
              {busy ? t("saving") : t("save")}
            </button>
            <button type="button" disabled={busy || !ready} className={lightButton} onClick={() => save(false)}>
              {tp("unpublish")}
            </button>
          </>
        ) : (
          <>
            <button type="button" disabled={busy || !ready} className={darkButton} onClick={() => save(true)}>
              {tp("publish")}
            </button>
            <button type="submit" disabled={busy || !ready} className={lightButton}>
              {busy ? t("saving") : t("saveDraft")}
            </button>
          </>
        )}
        {product && !published && (
          <button type="button" disabled={busy || !ready} className={`${textButton} px-3 text-sale hover:text-warn-ink`} onClick={() => setAsking(true)}>
            {t("deleteDraft")}
          </button>
        )}
        <span role="alert" className="text-sm font-semibold text-sale">
          {wrong ? te("summary", { count: wrong }) : problem}
        </span>
      </div>

      <Dialog open={asking} onClose={() => setAsking(false)} title={t("deleteQuestion")}>
        <p className="m-0 text-[15px]">{t("deleteText")}</p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={busy}
            className={redButton}
            onClick={() =>
              run(
                () => deleteDraft(product!.id),
                () => {
                  setDirty(false);
                  showToast(t("deleted"));
                  router.push(routes.admin.products);
                },
                () => setAsking(false),
              )
            }
          >
            {t("deleteDraft")}
          </button>
          <button type="button" className={lightButton} onClick={() => setAsking(false)}>
            {t("keep")}
          </button>
        </div>
      </Dialog>
      {unsaved}
    </form>
  );
}

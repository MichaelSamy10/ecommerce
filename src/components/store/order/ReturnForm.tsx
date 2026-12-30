"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { checkReturn, MAX_PHOTO_BYTES, MAX_PHOTOS, RETURN_REASONS, type ReturnErrors } from "@/lib/returns";
import { routes } from "@/lib/routes";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { requestReturn } from "@/server/return-actions";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Photo } from "@/components/ui/Photo";
import { useFormatPrice } from "@/components/ui/Price";
import { Select } from "@/components/ui/Select";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { TextArea } from "@/components/ui/TextArea";
import { showToast } from "@/components/ui/Toast";

type Item = { id: number; label: string; image: string | null; price: number; max: number; finalSale: boolean };
type Props = { token: string; card: boolean; items: Item[] };
type Picked = { key: string; url: string; blob: Blob };

const card = "flex flex-col gap-3.5 rounded-card bg-surface p-4 lg:p-6";

/** Return request (S-21, FR-024): items and quantities, reason, comment, photos, where to refund. */
export function ReturnForm({ token, card: paidByCard, items }: Props) {
  const t = useTranslations("returnForm");
  const tr = useTranslations("returnReasons");
  const te = useTranslations("checkout.errors");
  const money = useFormatPrice();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [method, setMethod] = useState<"bank" | "wallet">("bank");
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [errors, setErrors] = useState<ReturnErrors>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [sending, start] = useTransition();

  // Let the browser forget the previews when the page goes away.
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const error = (f: keyof ReturnErrors) => errors[f] && te(errors[f] as "required");
  const clear = (f: keyof ReturnErrors) => setErrors((e) => ({ ...e, [f]: undefined }));
  const total = items.reduce((n, i) => n + i.price * (quantities[i.id] ?? 0), 0);

  function show(found: ReturnErrors) {
    setErrors(found);
    const first = (["items", "reason", "comment", "photos", "method", "account"] as const).find((f) => found[f]);
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]:not([disabled])`)?.focus();
  }

  async function addPhotos(files: File[]) {
    clear("photos");
    const added: Picked[] = [];
    let wrong: string | undefined = photos.length + files.length > MAX_PHOTOS ? "photoCount" : undefined;
    for (const file of files.slice(0, MAX_PHOTOS - photos.length)) {
      if (file.size > MAX_PHOTO_BYTES) wrong = "photoSize";
      else {
        try {
          const blob = await shrinkPhoto(file);
          const url = URL.createObjectURL(blob);
          urls.current.push(url);
          added.push({ key: url, url, blob });
        } catch {
          wrong = "photo";
        }
      }
    }
    setPhotos((p) => [...p, ...added].slice(0, MAX_PHOTOS));
    if (wrong) setErrors((e) => ({ ...e, photos: wrong }));
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    setProblem(null);
    const data = new FormData(e.currentTarget);
    const details = {
      items: Object.entries(quantities).filter(([, q]) => q > 0).map(([id, quantity]) => ({ id: Number(id), quantity })),
      reason: String(data.get("reason") ?? ""),
      comment: String(data.get("comment") ?? ""),
      method: paidByCard ? "card" : method,
      account: String(data.get("account") ?? ""),
    };
    const checked = checkReturn(details);
    if (!checked.ok) return show(checked.errors);
    show({});
    const form = new FormData();
    form.set("details", JSON.stringify(details));
    photos.forEach((p, i) => form.append("photos", p.blob, `photo-${i + 1}.jpg`));
    start(async () => {
      try {
        const result = await requestReturn(token, form);
        if (result.status === "invalid") return show(result.errors);
        if (result.status === "requested") showToast(t("done"));
        else showToast(t("closed"));
        router.push(routes.order(token));
      } catch {
        setProblem(t("failed"));
      }
    });
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
      <div className={card}>
      <fieldset className="m-0 flex min-w-0 flex-col gap-3.5 border-0 p-0" aria-describedby={errors.items ? "items-error" : undefined}>
        <legend className="p-0 pb-3 text-[15px] font-semibold">{t("items")}</legend>
        {items.map((i) => {
          const picked = (quantities[i.id] ?? 0) > 0;
          return (
            <div key={i.id} className={`flex items-center gap-3 ${i.max ? "" : "opacity-60"}`}>
              <label className={`flex min-w-0 flex-1 items-center gap-3 text-sm ${i.max ? "cursor-pointer" : ""}`}>
                <input
                  type="checkbox"
                  name="items"
                  checked={picked}
                  disabled={!i.max}
                  onChange={(e) => {
                    setQuantities((q) => ({ ...q, [i.id]: e.target.checked ? 1 : 0 }));
                    clear("items");
                  }}
                  className="h-5 w-5 flex-none accent-accent"
                />
                {i.image && <Photo src={i.image} alt="" width={48} height={64} className="h-16 w-12 flex-none rounded-lg bg-sand object-cover" />}
                <span className="flex min-w-0 flex-col">
                  <span>{i.label}</span>
                  <span className="text-muted">{i.finalSale ? t("finalSale") : i.max ? money(i.price) : t("alreadyReturned")}</span>
                </span>
              </label>
              {picked && i.max > 1 && (
                <select
                  aria-label={t("quantityOf", { item: i.label })}
                  value={quantities[i.id]}
                  onChange={(e) => setQuantities((q) => ({ ...q, [i.id]: Number(e.target.value) }))}
                  className="h-11 flex-none cursor-pointer rounded-control border border-field bg-surface px-3 text-[15px]"
                >
                  {Array.from({ length: i.max }, (_, k) => (
                    <option key={k} value={k + 1}>
                      {k + 1}
                    </option>
                  ))}
                </select>
              )}
            </div>
          );
        })}
        {errors.items && (
          <p id="items-error" role="alert" className="m-0 text-[13px] font-semibold text-sale">
            {error("items")}
          </p>
        )}
      </fieldset>
      </div>

      <div className={card}>
        <Select name="reason" label={t("reason")} defaultValue="" error={error("reason")} onChange={() => clear("reason")}>
          <option value="" disabled>
            {t("choose")}
          </option>
          {RETURN_REASONS.map((r) => (
            <option key={r} value={r}>
              {tr(r)}
            </option>
          ))}
        </Select>
        <TextArea name="comment" label={t("comment")} optionalLabel={t("optional")} maxLength={500} error={error("comment")} onChange={() => clear("comment")} />
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold">
            {t("photos")} <span className="font-normal text-muted">{t("optional")}</span>
          </span>
          <div className="flex flex-wrap gap-2.5">
            {photos.map((p, i) => (
              <span key={p.key} className="relative h-24 w-20 overflow-hidden rounded-lg bg-sand">
                {/* A picture still in the browser: nothing for next/image to do. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={t("photoAlt", { number: i + 1 })} className="h-full w-full object-cover" />
                <button
                  type="button"
                  aria-label={t("removePhoto", { number: i + 1 })}
                  onClick={() => setPhotos((all) => all.filter((x) => x.key !== p.key))}
                  className="absolute end-0 top-0 flex h-9 w-9 cursor-pointer items-center justify-center rounded-es-lg border-0 bg-surface/90 text-ink hover:text-sale"
                >
                  <Icon name="close" width={16} height={16} />
                </button>
              </span>
            ))}
            {photos.length < MAX_PHOTOS && (
              <label className="flex h-24 cursor-pointer items-center rounded-lg border border-dashed border-field px-4 text-sm font-semibold text-accent focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25 hover:border-accent">
                {t("addPhotos")}
                <input
                  type="file"
                  name="photos"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  aria-describedby="photos-note"
                  className="sr-only"
                  onChange={(e) => {
                    const files = [...(e.target.files ?? [])];
                    e.target.value = "";
                    if (files.length) void addPhotos(files);
                  }}
                />
              </label>
            )}
          </div>
          <span id="photos-note" role={errors.photos ? "alert" : undefined} className={`text-[13px] ${errors.photos ? "font-semibold text-sale" : "text-muted"}`}>
            {error("photos") || t("photosHint")}
          </span>
        </div>
      </div>

      <div className={card}>
        <div className="flex justify-between gap-4 text-[15px] font-semibold">
          <span>{t("refund")}</span>
          <span data-testid="refund-total">{money(total)}</span>
        </div>
        {paidByCard ? (
          <p className="m-0 text-sm text-ink-soft">{t("toCard")}</p>
        ) : (
          <>
            <fieldset className="m-0 flex flex-wrap gap-x-6 gap-y-2 border-0 p-0">
              <legend className="mb-2 p-0 text-sm font-semibold">{t("method")}</legend>
              {(["bank", "wallet"] as const).map((m) => (
                <label key={m} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-[15px]">
                  <input
                    type="radio"
                    name="method"
                    checked={method === m}
                    onChange={() => {
                      setMethod(m);
                      clear("account");
                    }}
                    className="h-5 w-5 accent-accent"
                  />
                  {t(m)}
                </label>
              ))}
            </fieldset>
            <Field
              key={method}
              name="account"
              dir="ltr"
              autoComplete="off"
              label={t(method === "bank" ? "iban" : "walletNumber")}
              hint={t("accountHint")}
              placeholder={method === "bank" ? "EG00 0000 0000 0000 0000 0000 0000 0" : "01xxxxxxxxx"}
              inputMode={method === "bank" ? "text" : "tel"}
              error={error("account")}
              onChange={() => clear("account")}
            />
          </>
        )}
      </div>

      <div role="alert" className="text-sm font-semibold text-sale empty:hidden">
        {problem}
      </div>
      <SubmitButton busy={sending} className="lg:self-start">
        {sending ? t("sending") : t("submit")}
      </SubmitButton>
    </form>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { MAX_PRODUCT_PHOTOS, type ProductInputColour } from "@/lib/product-form";
import { MAX_PHOTO_BYTES } from "@/lib/returns";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { uploadProductPhoto } from "@/server/admin/product-actions";
import { textButton } from "@/components/admin/styles";
import { Icon } from "@/components/ui/Icon";
import { Photo } from "@/components/ui/Photo";

/** A photo on its way up (`file` set, no `url` yet), or uploaded. */
export type EditorPhoto = { key: string; url: string | null; colour: string | null; file?: File; preview?: string; state?: "sending" | "failed" | "tooBig" | "notPhoto" };

type Props = { photos: EditorPhoto[]; onChange: (change: (photos: EditorPhoto[]) => EditorPhoto[]) => void; colours: ProductInputColour[]; error?: string };

/** The product's photos (S-29): upload, drag to order (the first is the main one), which colour each shows. */
export function PhotoList({ photos, onChange, colours, error }: Props) {
  const t = useTranslations("admin.editor");
  const [dragged, setDragged] = useState<string | null>(null);
  const previews = useRef<string[]>([]);
  useEffect(() => () => previews.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const patch = (key: string, change: Partial<EditorPhoto>) => onChange((all) => all.map((p) => (p.key === key ? { ...p, ...change } : p)));
  const move = (key: string, to: number) =>
    onChange((all) => {
      const from = all.findIndex((p) => p.key === key);
      if (from < 0 || to < 0 || to >= all.length) return all;
      const next = [...all];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });

  // One photo failing leaves the others alone; its Retry sends it again.
  async function send(key: string, file: File) {
    patch(key, { state: "sending" });
    try {
      let small: Blob;
      try {
        small = await shrinkPhoto(file, 2000);
      } catch {
        return patch(key, { state: "notPhoto" });
      }
      const form = new FormData();
      form.set("photo", small, "photo.jpg");
      const result = await uploadProductPhoto(form);
      patch(key, result.ok ? { url: result.url, state: undefined, file: undefined } : { state: "failed" });
    } catch {
      patch(key, { state: "failed" });
    }
  }

  function add(files: File[]) {
    const added = files.map((file): EditorPhoto => {
      const tooBig = file.size > MAX_PHOTO_BYTES;
      const preview = tooBig ? undefined : URL.createObjectURL(file);
      if (preview) previews.current.push(preview);
      return { key: crypto.randomUUID(), url: null, colour: null, file, preview, state: tooBig ? "tooBig" : "sending" };
    });
    onChange((all) => [...all, ...added]);
    // One at a time: phone photos are heavy.
    void added.reduce((before, p) => before.then(() => (p.state === "sending" ? send(p.key, p.file!) : undefined)), Promise.resolve());
  }

  return (
    <div className="flex flex-col gap-3">
      <ul aria-label={t("photos")} className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 xl:grid-cols-4">
        {photos.map((p, i) => (
          <li
            key={p.key}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", p.key);
              setDragged(p.key);
            }}
            onDragOver={(e) => dragged && e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (dragged) move(dragged, i);
              setDragged(null);
            }}
            onDragEnd={() => setDragged(null)}
            data-testid="product-photo"
            className={`flex cursor-grab flex-col gap-2 rounded-control border border-line p-2 ${dragged === p.key ? "opacity-50" : ""}`}
          >
            <span className="relative block aspect-[3/4] overflow-hidden rounded-lg bg-sand">
              {p.url ? (
                <Photo src={p.url} alt={t("photoAlt", { number: i + 1 })} fill sizes="220px" draggable={false} className="object-cover" />
              ) : p.preview && p.state !== "notPhoto" ? (
                // eslint-disable-next-line @next/next/no-img-element -- still only in this browser
                <img src={p.preview} alt={t("photoAlt", { number: i + 1 })} draggable={false} className={`h-full w-full object-cover ${p.state ? "opacity-50" : ""}`} />
              ) : null}
              {i === 0 && <span className="absolute start-1.5 top-1.5 rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-white">{t("mainPhoto")}</span>}
              <button type="button" aria-label={t("removePhoto", { number: i + 1 })} onClick={() => onChange((all) => all.filter((x) => x.key !== p.key))} className="absolute end-1 top-1 flex h-9 w-9 items-center justify-center rounded-full border-0 bg-surface/90 text-ink hover:text-sale">
                <Icon name="close" size={16} />
              </button>
            </span>
            {p.state === "sending" ? (
              <span className="text-[13px] text-muted">{t("uploading")}</span>
            ) : p.state ? (
              <span role="alert" className="text-[13px] font-semibold text-sale">
                {t(p.state)}{" "}
                {p.state === "failed" && (
                  <button type="button" className={textButton} onClick={() => void send(p.key, p.file!)}>
                    <Icon name="refresh" size={16} className="me-1 inline align-middle" />
                    {t("retry")}
                  </button>
                )}
              </span>
            ) : (
              <select aria-label={t("photoColour", { number: i + 1 })} value={p.colour ?? ""} onChange={(e) => patch(p.key, { colour: e.target.value || null })} className="h-9 w-full rounded-lg border border-field bg-surface px-2 text-[13px]">
                <option value="">{t("anyColour")}</option>
                {colours.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.nameEn || c.nameAr || "–"}
                  </option>
                ))}
              </select>
            )}
            <span className="flex justify-between">
              <button type="button" disabled={i === 0} aria-label={t("moveEarlier", { number: i + 1 })} onClick={() => move(p.key, i - 1)} className="flex h-9 w-9 items-center justify-center rounded-lg border-0 bg-transparent text-ink hover:text-accent disabled:opacity-30">
                <Icon name="back" size={18} />
              </button>
              <button type="button" disabled={i === photos.length - 1} aria-label={t("moveLater", { number: i + 1 })} onClick={() => move(p.key, i + 1)} className="flex h-9 w-9 items-center justify-center rounded-lg border-0 bg-transparent text-ink hover:text-accent disabled:opacity-30">
                <Icon name="forward" size={18} />
              </button>
            </span>
          </li>
        ))}
      </ul>
      {photos.length < MAX_PRODUCT_PHOTOS && (
        <label className="flex min-h-14 cursor-pointer items-center justify-center rounded-control border border-dashed border-field px-4 text-sm font-semibold text-accent focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25 hover:border-accent">
          {t("addPhotos")}
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              const files = [...(e.target.files ?? [])].slice(0, MAX_PRODUCT_PHOTOS - photos.length);
              e.target.value = "";
              if (files.length) add(files);
            }}
          />
        </label>
      )}
      <p className="m-0 text-[13px] text-muted">{t("photosHint")}</p>
      {error && (
        <p role="alert" className="m-0 text-[13px] font-semibold text-sale">
          {error}
        </p>
      )}
    </div>
  );
}

"use client";

import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { routes } from "@/lib/routes";
import { stockStatus } from "@/lib/stock";
import { addToCart, type AddToCartResult } from "@/server/cart-actions";
import type { ProductVariant, SizeChartData } from "@/server/product";
import { Icon } from "@/components/ui/Icon";
import { ProductGallery, type GalleryImage } from "./ProductGallery";
import { SizeGuide } from "./SizeGuide";

export type ViewProduct = {
  images: (GalleryImage & { colour: string | null })[];
  colours: { key: string; name: string; hex: string }[];
  sizes: string[];
  variants: ProductVariant[];
  sizeChart: SizeChartData | null;
};

type Props = {
  product: ViewProduct;
  /** name and price, rendered on the server */
  header: ReactNode;
  /** delivery note, description, material and care, rendered on the server */
  details: ReactNode;
};

type Notice = AddToCartResult | { status: "error" };

/**
 * Product page body (S-05, J-04): photos, colour, size with live stock, quantity and Add to cart.
 * A size must be chosen; sold-out sizes can't be; the quantity is capped at the stock (FR-007, FR-009).
 */
export function ProductView({ product, header, details }: Props) {
  const t = useTranslations("productPage");
  const ids = { colour: useId(), size: useId(), sizeError: useId() };

  // Stock as last seen: from the page, then from each Add to cart answer.
  const [stock, setStock] = useState<Record<number, number>>({});
  const available = (v: ProductVariant) => stock[v.id] ?? v.available;
  const variant = (colour: string, size: string) =>
    product.variants.find((v) => v.colour === colour && v.size === size);
  const colourStock = (colour: string) =>
    product.variants.filter((v) => v.colour === colour).reduce((n, v) => n + available(v), 0);

  const firstInStock = product.colours.find((c) => colourStock(c.key) > 0) ?? product.colours[0];
  const [colour, setColour] = useState(firstInStock?.key ?? "");
  const [size, setSize] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [sizeError, setSizeError] = useState(false);
  const [capped, setCapped] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, startTransition] = useTransition();
  const sizeGroup = useRef<HTMLDivElement>(null);

  const photoFor = (key: string) => Math.max(0, product.images.findIndex((i) => i.colour === key));
  const [photo, setPhoto] = useState(() => photoFor(colour));

  const chosen = size ? variant(colour, size) : undefined;
  const chosenStock = chosen ? available(chosen) : 0;
  const colourSoldOut = colourStock(colour) === 0;
  const colourName = product.colours.find((c) => c.key === colour)?.name ?? "";
  const sizeStatus = chosen ? stockStatus(chosenStock) : null;

  function pickColour(key: string) {
    setColour(key);
    setPhoto(photoFor(key));
    setNotice(null);
    setCapped(false);
    // Keep the size if the new colour has it in stock.
    const same = size ? variant(key, size) : undefined;
    if (!same || available(same) === 0) setSize(null);
    else setQty((q) => Math.min(q, available(same)));
  }

  function pickSize(s: string) {
    const v = variant(colour, s);
    if (!v || available(v) === 0) return;
    setSize(s);
    setSizeError(false);
    setCapped(false);
    setNotice(null);
    setQty((q) => Math.max(1, Math.min(q, available(v))));
  }

  function increase() {
    if (chosen && qty >= chosenStock) return setCapped(true);
    setQty((q) => Math.min(99, q + 1));
    setCapped(false);
  }

  function decrease() {
    setQty((q) => Math.max(1, q - 1));
    setCapped(false);
  }

  function add() {
    if (colourSoldOut || pending) return;
    if (!chosen) {
      setSizeError(true);
      setNotice(null);
      sizeGroup.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
      return;
    }
    const v = chosen;
    setCapped(false);
    startTransition(async () => {
      try {
        const result = await addToCart(v.id, qty);
        setStock((s) => ({ ...s, [v.id]: result.available }));
        if (result.status === "soldOut") setSize(null);
        if (result.status !== "added") setQty((q) => Math.max(1, Math.min(q, result.available)));
        setNotice(result);
      } catch {
        setNotice({ status: "error" });
      }
    });
  }

  return (
    <div className="lg:flex lg:items-start lg:gap-12">
      <div className="min-w-0 lg:sticky lg:top-6 lg:flex-[999_1_560px]">
        <ProductGallery images={product.images} index={photo} onIndexChange={setPhoto} />
      </div>

      <div className="flex flex-col px-5 pt-5 lg:max-w-[480px] lg:flex-[1_1_380px] lg:gap-[22px] lg:p-0">
        {header}

        <div className="my-[18px] h-px bg-line lg:hidden" />

        {/* Colour */}
        {product.colours.length > 0 && (
          <div className="flex flex-col gap-2.5">
            <span id={ids.colour} className="text-sm lg:text-[15px]">
              <span className="text-muted">{t("colour")} </span>
              <span className="font-semibold">{colourName}</span>
            </span>
            <div role="group" aria-labelledby={ids.colour} className="flex flex-wrap gap-2.5">
              {product.colours.map((c) => {
                const on = c.key === colour;
                const out = colourStock(c.key) === 0;
                return (
                  <button
                    key={c.key}
                    type="button"
                    aria-label={out ? t("colourSoldOut", { colour: c.name }) : c.name}
                    aria-pressed={on}
                    onClick={() => pickColour(c.key)}
                    className={`h-11 w-11 cursor-pointer rounded-full border-2 bg-surface p-[3px] ${
                      on ? "border-ink" : "border-transparent hover:border-field"
                    }`}
                  >
                    <span
                      className={`block h-full w-full rounded-full border border-black/15 ${out ? "opacity-40" : ""}`}
                      style={{ background: c.hex }}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Size */}
        <div className="flex flex-col gap-2.5 pt-5 lg:pt-0">
          <div className="flex items-baseline justify-between">
            <span id={ids.size} className="text-sm text-muted lg:text-[15px]">
              {t("size")}
            </span>
            {product.sizeChart && <SizeGuide chart={product.sizeChart} />}
          </div>
          <div
            ref={sizeGroup}
            role="group"
            aria-labelledby={ids.size}
            aria-describedby={sizeError ? ids.sizeError : undefined}
            className="grid grid-cols-5 gap-2"
          >
            {product.sizes.map((s) => {
              const v = variant(colour, s);
              const out = !v || available(v) === 0;
              const on = s === size;
              return (
                <button
                  key={s}
                  type="button"
                  disabled={out}
                  aria-pressed={on}
                  aria-label={out ? t("sizeSoldOut", { size: s }) : undefined}
                  onClick={() => pickSize(s)}
                  className={`h-12 rounded-control border text-[15px] font-semibold lg:h-[50px] ${
                    on
                      ? "cursor-pointer border-ink bg-ink text-white"
                      : out
                        ? "cursor-not-allowed border-line bg-disabled text-disabled-ink line-through"
                        : `cursor-pointer bg-surface text-ink hover:border-ink ${sizeError ? "border-sale" : "border-field"}`
                  }`}
                >
                  <span dir="ltr">{s}</span>
                </button>
              );
            })}
          </div>
          {sizeError && (
            <span id={ids.sizeError} role="alert" className="text-sm font-semibold text-sale lg:text-[15px]">
              {t("chooseSize")}
            </span>
          )}
          {sizeStatus && sizeStatus !== "out" && (
            <span className={`text-sm font-semibold lg:text-[15px] ${sizeStatus === "low" ? "text-sale" : "text-accent"}`}>
              {sizeStatus === "low" ? t("onlyLeft", { count: chosenStock }) : t("inStock")}
            </span>
          )}
        </div>

        {/* Quantity and Add to cart */}
        <div className="flex flex-col pt-5 lg:pt-0">
          <div className="flex items-stretch gap-2.5">
            {!colourSoldOut && (
              <div
                role="group"
                aria-label={t("quantity")}
                className="flex h-[52px] items-center rounded-control border border-field lg:h-[54px]"
              >
                <button
                  type="button"
                  aria-label={t("decrease")}
                  onClick={decrease}
                  disabled={qty <= 1}
                  className="flex h-full w-11 cursor-pointer items-center justify-center border-0 bg-transparent text-ink hover:text-accent disabled:cursor-default disabled:text-disabled-ink lg:w-[46px]"
                >
                  <Icon name="minus" size={18} />
                </button>
                <span aria-live="polite" className="min-w-6 text-center text-base font-semibold">
                  {qty}
                </span>
                <button
                  type="button"
                  aria-label={t("increase")}
                  onClick={increase}
                  className="flex h-full w-11 cursor-pointer items-center justify-center border-0 bg-transparent text-ink hover:text-accent lg:w-[46px]"
                >
                  <Icon name="plus" size={18} />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={add}
              disabled={colourSoldOut}
              aria-disabled={pending || undefined}
              className="h-[52px] flex-1 cursor-pointer rounded-control border-0 bg-ink text-base font-semibold text-white hover:bg-ink-soft disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-ink lg:h-[54px]"
            >
              {colourSoldOut ? t("outOfStock") : pending ? t("adding") : t("addToCart")}
            </button>
          </div>
          {capped && chosen && (
            <span role="status" className="pt-2 text-[13px] text-sale">
              {t("onlyAvailable", { count: chosenStock })}
            </span>
          )}
          <div role="status">{notice && <AddNotice notice={notice} />}</div>
        </div>

        <div className="flex flex-col gap-[22px] pt-6 lg:pt-0">{details}</div>
      </div>
    </div>
  );
}

/** What happened after Add to cart: the "Added to cart" note with View cart, or why not. */
function AddNotice({ notice }: { notice: Notice }) {
  const t = useTranslations("productPage");

  if (notice.status === "added" || (notice.status === "limit" && notice.added > 0)) {
    return (
      <div className="mt-3.5 flex items-center justify-between gap-2.5 rounded-control bg-accent-soft px-3.5 py-3 text-accent">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <Icon name="check" size={20} />
          {notice.status === "added" ? t("added") : t("addedSome", { available: notice.available, added: notice.added })}
        </span>
        <ViewCart />
      </div>
    );
  }

  const text =
    notice.status === "limit"
      ? t("allInCart", { available: notice.available })
      : notice.status === "soldOut"
        ? t("justSoldOut")
        : notice.status === "unavailable"
          ? t("noLongerSold")
          : t("addError");
  return (
    <div className="mt-3.5 flex items-center justify-between gap-2.5 rounded-control bg-warn-soft px-3.5 py-3 text-sm font-semibold text-warn-ink">
      <span>{text}</span>
      {notice.status === "limit" && <ViewCart />}
    </div>
  );
}

function ViewCart() {
  const t = useTranslations("productPage");
  return (
    <Link href={routes.cart} className="inline-flex min-h-8 shrink-0 items-center text-sm font-semibold">
      {t("viewCart")}
    </Link>
  );
}

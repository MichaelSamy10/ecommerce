"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { withLineQuantity, type CartData, type CartLine } from "@/lib/cart";
import { routes } from "@/lib/routes";
import { removeCartLine, updateCartLine } from "@/server/cart-actions";
import { Icon } from "@/components/ui/Icon";
import { Photo } from "@/components/ui/Photo";
import { useFormatPrice } from "@/components/ui/Price";

const placeholders = ["bg-sand", "bg-sage", "bg-wheat"];

/**
 * Cart page body (S-07, J-05). Quantity changes and removals show at once (totals included); the
 * server then saves them, rechecks stock and sends the page back with the header count.
 */
export function CartView({ cart }: { cart: CartData }) {
  const t = useTranslations("cartPage");
  const format = useFormatPrice();
  const [shown, change] = useOptimistic(cart, (c: CartData, a: { id: number; quantity: number }) =>
    withLineQuantity(c, a.id, a.quantity),
  );
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function setQuantity(line: CartLine, quantity: number) {
    setFailed(false);
    startTransition(async () => {
      change({ id: line.id, quantity });
      try {
        if (quantity === 0) await removeCartLine(line.id);
        else await updateCartLine(line.id, quantity);
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    <>
      <CartTitle count={shown.count} />
      {shown.lines.length === 0 ? (
        <EmptyCart />
      ) : (
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-10">
          <ul aria-label={t("items")} className="m-0 flex min-w-0 flex-1 list-none flex-col gap-3 p-0 lg:gap-4">
            {shown.lines.map((line, i) => (
              <CartLineCard key={line.id} line={line} index={i} onQuantity={(q) => setQuantity(line, q)} />
            ))}
          </ul>

          <section
            aria-labelledby="cart-summary"
            className="flex flex-col gap-2.5 border-t border-line bg-surface px-5 pb-6 pt-[18px] max-lg:-mx-4 lg:sticky lg:top-6 lg:w-[380px] lg:flex-none lg:rounded-card lg:border lg:p-6"
          >
            <h2 id="cart-summary" className="sr-only lg:not-sr-only lg:m-0 lg:mb-1 lg:font-heading lg:text-lg lg:font-semibold">
              {t("summary")}
            </h2>
            <div className="flex justify-between gap-4 text-[15px]">
              <span className="text-muted">{t("subtotal")}</span>
              <span className="font-semibold" data-testid="cart-subtotal">
                {format(shown.subtotal)}
              </span>
            </div>
            <div className="flex justify-between gap-4 text-sm text-muted">
              <span>{t("delivery")}</span>
              <span>{t("deliveryAtCheckout")}</span>
            </div>

            <div role="status" className="text-sm empty:hidden">
              {failed ? (
                <span className="font-semibold text-sale">{t("error")}</span>
              ) : pending ? (
                <span className="text-muted">{t("updating")}</span>
              ) : null}
            </div>

            {shown.blocked ? (
              <>
                <span
                  aria-disabled="true"
                  className="mt-1.5 flex h-[52px] cursor-not-allowed items-center justify-center rounded-control bg-disabled text-base font-semibold text-disabled-ink"
                >
                  {t("checkout")}
                </span>
                <p className="m-0 text-[13px] font-semibold text-warn-ink">{t("blocked")}</p>
              </>
            ) : (
              <Link
                href={routes.checkout}
                className="mt-1.5 flex h-[52px] items-center justify-center rounded-control bg-ink text-base font-semibold text-white no-underline hover:bg-ink-soft hover:text-white"
              >
                {t("checkout")}
              </Link>
            )}
            <Link
              href={routes.home}
              className="flex h-11 items-center justify-center text-[15px] font-semibold text-ink hover:text-accent"
            >
              {t("continueShopping")}
            </Link>
          </section>
        </div>
      )}
    </>
  );
}

/** "Cart (2)": the page heading, with the item count when there is one. */
export function CartTitle({ count }: { count: number }) {
  const t = useTranslations("cartPage");
  return (
    <h1 className="m-0 pb-4 font-heading text-xl font-semibold lg:pb-6 lg:text-[28px]">
      {t("title")}
      {count > 0 && (
        <>
          {" "}
          <span className="font-normal text-muted">{t("titleCount", { count })}</span>
        </>
      )}
    </h1>
  );
}

function CartLineCard({ line, index, onQuantity }: { line: CartLine; index: number; onQuantity: (q: number) => void }) {
  const t = useTranslations("cartPage");
  const locale = useLocale() as Locale;
  const format = useFormatPrice();
  const name = line.name[locale];
  const atLimit = !line.unavailable && line.quantity >= line.available;

  return (
    <li className="flex flex-col gap-2.5 rounded-card bg-surface p-3 lg:p-4">
      <div className="flex gap-3 lg:gap-4">
        <Link
          href={routes.product(line.slug)}
          tabIndex={-1}
          aria-hidden="true"
          className={`relative h-[116px] w-[88px] flex-none overflow-hidden rounded-[10px] lg:h-[140px] lg:w-[106px] ${placeholders[index % 3]}`}
        >
          {line.image && (
            <Photo
              src={line.image.url}
              alt=""
              fill
              sizes="106px"
              className={`object-cover ${line.unavailable ? "opacity-50" : ""}`}
            />
          )}
        </Link>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex justify-between gap-2">
            <Link
              href={routes.product(line.slug)}
              className={`text-[15px] font-semibold leading-normal no-underline hover:text-accent lg:text-base ${line.unavailable ? "text-muted" : "text-ink"}`}
            >
              {name}
            </Link>
            <button
              type="button"
              aria-label={t("remove", { name })}
              onClick={() => onQuantity(0)}
              className="-me-1.5 -mt-1.5 flex h-9 w-9 flex-none cursor-pointer items-center justify-center border-0 bg-transparent text-muted hover:text-sale"
            >
              <Icon name="trash" size={18} />
            </button>
          </div>
          <span className="text-[13px] text-muted lg:text-sm">
            {t("colourSize", { colour: line.colour[locale], size: line.size })}
          </span>

          <div className="mt-auto flex items-center justify-between gap-3 pt-2">
            {line.unavailable ? (
              <span />
            ) : (
              <div
                role="group"
                aria-label={t("quantityOf", { name })}
                className="flex h-10 items-center rounded-[10px] border border-field"
              >
                <button
                  type="button"
                  aria-label={t("decrease")}
                  disabled={line.quantity <= 1}
                  onClick={() => onQuantity(line.quantity - 1)}
                  className="flex h-full w-10 cursor-pointer items-center justify-center border-0 bg-transparent text-ink hover:text-accent disabled:cursor-default disabled:text-disabled-ink"
                >
                  <Icon name="minus" size={16} />
                </button>
                <span className="min-w-5 text-center font-semibold">{line.quantity}</span>
                <button
                  type="button"
                  aria-label={t("increase")}
                  disabled={atLimit}
                  onClick={() => onQuantity(line.quantity + 1)}
                  className="flex h-full w-10 cursor-pointer items-center justify-center border-0 bg-transparent text-ink hover:text-accent disabled:cursor-default disabled:text-disabled-ink"
                >
                  <Icon name="plus" size={16} />
                </button>
              </div>
            )}
            <span className={`text-[15px] font-semibold lg:text-base ${line.unavailable ? "text-muted line-through" : ""}`}>
              {format(line.price * line.quantity)}
            </span>
          </div>
          {atLimit && line.available <= 5 && !line.loweredFrom && (
            <span className="text-[13px] text-muted">{t("onlyAvailable", { count: line.available })}</span>
          )}
        </div>
      </div>

      {line.unavailable ? (
        <Flag>{t("noLongerAvailable")}</Flag>
      ) : line.loweredFrom ? (
        <Flag>{t("lowered", { count: line.quantity, from: line.loweredFrom })}</Flag>
      ) : null}
      {!line.unavailable && line.previousPrice !== null && (
        <Flag>{t("priceChanged", { price: format(line.price), was: format(line.previousPrice) })}</Flag>
      )}
    </li>
  );
}

function Flag({ children }: { children: React.ReactNode }) {
  return (
    <p className="m-0 flex items-center gap-2 rounded-[10px] bg-warn-soft px-2.5 py-2 text-[13px] font-semibold text-warn-ink">
      <Icon name="alert" size={16} className="flex-none" />
      {children}
    </p>
  );
}

function EmptyCart() {
  const t = useTranslations("cartPage");
  return (
    <section className="mx-auto flex max-w-[460px] flex-col items-center gap-3 py-14 text-center lg:py-20">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-surface text-muted">
        <Icon name="bag" size={28} />
      </span>
      <h2 className="m-0 font-heading text-xl font-semibold lg:text-2xl">{t("emptyTitle")}</h2>
      <p className="m-0 text-[15px] text-muted">{t("emptyText")}</p>
      <Link
        href={routes.home}
        className="mt-2 inline-flex h-[52px] items-center justify-center rounded-control bg-ink px-7 text-base font-semibold text-white no-underline hover:bg-ink-soft hover:text-white"
      >
        {t("continueShopping")}
      </Link>
    </section>
  );
}

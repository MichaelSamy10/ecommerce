"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import { placeOrder, type PlaceOrderResult } from "@/server/checkout-actions";

type Problem = "changed" | "network";

/**
 * Place order (S-09, FR-016). Disabled from the first tap until the answer comes back. Every try
 * from this page sends the same key, so a Retry after a network error can't make a second order.
 * On success it opens the confirmation page in place of this one and stays disabled, so going Back
 * never shows a button that could be tapped again or an error for an order that was made.
 */
export function PlaceOrderButton({ expectedTotal }: { expectedTotal: number }) {
  const t = useTranslations("checkout");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [checkoutKey] = useState(() => crypto.randomUUID());
  const [pending, startTransition] = useTransition();
  const [problem, setProblem] = useState<Problem | null>(null);
  const [placed, setPlaced] = useState(false);
  const busy = pending || placed;

  function place() {
    if (busy) return;
    setProblem(null);
    startTransition(async () => {
      let result: PlaceOrderResult;
      try {
        result = await placeOrder({ checkoutKey, payment: "cod", expectedTotal, locale });
      } catch {
        setProblem("network");
        return;
      }
      if (result.status === "placed") {
        setPlaced(true);
        router.replace(result.href);
      } else if (result.status === "stock") router.push(`${routes.cart}?notice=stock`);
      else if (result.status === "empty") router.push(routes.cart);
      else if (result.status === "delivery") router.push(routes.checkout);
      else if (result.status === "changed") {
        setProblem("changed");
        router.refresh();
      } else router.refresh(); // payment: the page re-renders without cash on delivery and says why
    });
  }

  return (
    <>
      <div role="alert" className="text-sm font-semibold text-sale empty:hidden">
        {problem === "network" ? t("placeError") : problem === "changed" ? t("changed") : null}
      </div>
      <button
        type="button"
        onClick={place}
        disabled={busy}
        className="h-[52px] cursor-pointer rounded-control border-0 bg-ink text-base font-semibold text-white hover:bg-ink-soft disabled:cursor-wait disabled:bg-ink-soft"
      >
        {busy ? t("placing") : problem === "network" ? t("retry") : t("placeOrder")}
      </button>
    </>
  );
}

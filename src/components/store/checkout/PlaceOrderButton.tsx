"use client";

import { useEffect, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { routes } from "@/lib/routes";
import { placeOrder, type PlaceOrderResult } from "@/server/checkout-actions";
import { usePaymentMethod } from "./PaymentChoice";

type Problem = "changed" | "network" | "gateway" | "failed";

/**
 * Place order / Pay now (S-09, FR-016). Disabled from the first tap until the answer comes back.
 * Every try from this page sends the same key for the chosen method, so a Retry after a network
 * error can't make a second order.
 * - Cash on delivery: opens the confirmation page in place of this one and stays disabled, so going
 *   Back never shows a button that could be tapped again or an error for an order that was made.
 * - Card (J-07): goes to the gateway's payment page. Coming Back from there re-enables the button;
 *   tapping it again reopens the same payment, never a second order.
 */
export function PlaceOrderButton({ expectedTotal }: { expectedTotal: number }) {
  const t = useTranslations("checkout");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { method } = usePaymentMethod();
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [pending, startTransition] = useTransition();
  const [problem, setProblem] = useState<Problem | null>(null);
  const [leaving, setLeaving] = useState(false);
  const busy = pending || leaving;

  // Back from the payment page: the browser may show this page as it was left, button disabled.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => e.persisted && setLeaving(false);
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  function place() {
    if (busy || !method) return;
    setProblem(null);
    startTransition(async () => {
      let result: PlaceOrderResult;
      try {
        result = await placeOrder({ checkoutKey: `${key}-${method}`, payment: method, expectedTotal, locale });
      } catch {
        setProblem("network");
        return;
      }
      if (result.status === "placed") {
        setLeaving(true);
        router.replace(result.href);
      } else if (result.status === "pay") {
        setLeaving(true);
        window.location.assign(result.href);
      } else if (result.status === "gateway" || result.status === "failed") {
        // That attempt is over: the next tap starts a fresh one.
        setKey(crypto.randomUUID());
        setProblem(result.status);
      } else if (result.status === "stock") router.push(`${routes.cart}?notice=stock`);
      else if (result.status === "empty") router.push(routes.cart);
      else if (result.status === "delivery") router.push(routes.checkout);
      else if (result.status === "changed") {
        setProblem("changed");
        router.refresh();
      } else router.refresh(); // payment: the page re-renders without that method and says why
    });
  }

  const message = {
    network: t("placeError"),
    changed: t("changed"),
    gateway: t("gatewayError"),
    failed: t("paymentFailed"),
  };
  const card = method === "card";

  return (
    <>
      <div role="alert" className="text-sm font-semibold text-sale empty:hidden">
        {problem ? message[problem] : null}
      </div>
      <button
        type="button"
        onClick={place}
        disabled={busy || !method}
        className="h-[52px] cursor-pointer rounded-control border-0 bg-ink text-base font-semibold text-white hover:bg-ink-soft disabled:cursor-wait disabled:bg-ink-soft"
      >
        {busy ? (card ? t("redirecting") : t("placing")) : problem === "network" ? t("retry") : card ? t("payNow") : t("placeOrder")}
      </button>
    </>
  );
}

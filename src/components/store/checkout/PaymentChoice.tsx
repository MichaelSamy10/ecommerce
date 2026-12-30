"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";

export type Method = "cod" | "card";

const Ctx = createContext<{ method: Method | null; setMethod: (m: Method) => void }>({ method: null, setMethod: () => {} });

/** Shares the chosen payment method between the options (left) and the button (summary box). */
export function PaymentProvider({ initial, children }: { initial: Method | null; children: ReactNode }) {
  const [method, setMethod] = useState<Method | null>(initial);
  return <Ctx.Provider value={{ method, setMethod }}>{children}</Ctx.Provider>;
}

export function usePaymentMethod() {
  return useContext(Ctx);
}

/**
 * Payment options (S-09): cash on delivery and card. An option that can't be used is shown greyed
 * out with the reason: COD above its limit (FR-014), or card turned off.
 */
export function PaymentOptions({ cod, card, codNote }: { cod: boolean; card: boolean; codNote: string }) {
  const t = useTranslations("checkout");
  const { method, setMethod } = usePaymentMethod();
  const box = (on: boolean, picked: boolean) =>
    `flex items-start gap-3 rounded-card border-2 bg-surface p-4 ${
      !on ? "border-transparent opacity-60" : picked ? "cursor-pointer border-accent" : "cursor-pointer border-transparent hover:border-field"
    }`;

  return (
    <fieldset className="m-0 flex flex-col gap-2.5 border-0 p-0">
      <legend className="px-1 pb-2.5 text-[15px] font-semibold lg:text-base">{t("paymentMethod")}</legend>
      <label className={box(cod, method === "cod")}>
        <input
          type="radio"
          name="payment"
          value="cod"
          checked={method === "cod"}
          onChange={() => setMethod("cod")}
          disabled={!cod}
          className="mt-0.5 h-5 w-5 accent-accent"
        />
        <span className="flex flex-1 flex-col gap-0.5">
          <span className="text-[15px] font-semibold">{t("cod")}</span>
          <span className="text-[13px] text-muted">{codNote}</span>
        </span>
      </label>
      <label className={box(card, method === "card")}>
        <input
          type="radio"
          name="payment"
          value="card"
          checked={method === "card"}
          onChange={() => setMethod("card")}
          disabled={!card}
          className="mt-0.5 h-5 w-5 accent-accent"
        />
        <span className="flex flex-1 flex-col gap-1.5">
          <span className="text-[15px] font-semibold">{t("card")}</span>
          <span className="text-[13px] text-muted">{card ? t("cardText") : t("cardUnavailable")}</span>
          <span className="flex gap-1.5">
            {["Visa", "Mastercard", "Meeza"].map((b) => (
              <span key={b} className="rounded-md border border-field px-2 py-0.5 text-[11px] font-semibold" dir="ltr">
                {b}
              </span>
            ))}
          </span>
        </span>
      </label>
    </fieldset>
  );
}

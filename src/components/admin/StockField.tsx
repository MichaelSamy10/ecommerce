"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { setStock } from "@/server/admin/inventory-actions";
import { controlClass } from "@/components/ui/Field";
import { showToast } from "@/components/ui/Toast";
import { textButton } from "./styles";
import { useAdminAction } from "./useAdminAction";

/** The stock of one colour and size, changed in the table (S-30). Save, or Enter, appears once it differs. */
export function StockField({ id, stock, name }: { id: number; stock: number; name: string }) {
  const t = useTranslations("admin.inventory");
  const { busy, problem, run, clear } = useAdminAction();
  /** null: nothing typed, the saved number shows */
  const [typed, setTyped] = useState<string | null>(null);
  const changed = typed !== null && typed.trim() !== String(stock);

  return (
    <form
      noValidate
      className="flex flex-col gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        if (!changed || busy) return;
        run(
          () => setStock({ id, stock: typed, before: stock }),
          () => {
            setTyped(null);
            showToast(t("saved"));
          },
          // The table now shows the number as it is.
          ({ error }) => error === "stockChanged" && setTyped(null),
        );
      }}
    >
      <span className="flex items-center gap-3">
        <input
          aria-label={t("stockOf", { name })}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? `stock-${id}` : undefined}
          inputMode="numeric"
          dir="ltr"
          autoComplete="off"
          value={typed ?? String(stock)}
          onChange={(e) => {
            clear();
            setTyped(e.target.value);
          }}
          className={`${controlClass(problem)} max-w-[88px]`}
        />
        {changed && (
          <button type="submit" disabled={busy} aria-label={t("saveStock", { name })} className={textButton}>
            {t("save")}
          </button>
        )}
      </span>
      {problem && (
        <span id={`stock-${id}`} role="alert" className="max-w-[220px] text-[13px] font-semibold text-sale">
          {problem}
        </span>
      )}
    </form>
  );
}

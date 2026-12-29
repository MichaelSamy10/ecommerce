"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { deleteAddress, setDefaultAddress } from "@/server/profile-actions";
import type { SavedAddress } from "@/server/addresses";
import type { Zone } from "@/server/checkout";
import { Dialog } from "@/components/ui/Dialog";
import { showToast } from "@/components/ui/Toast";
import { AddressForm } from "./AddressForm";

type Props = { addresses: SavedAddress[]; zones: Zone[]; customer: { name: string; mobile: string } };
type Open = { kind: "form"; address: SavedAddress | null } | { kind: "delete"; address: SavedAddress } | null;

const link = "min-h-11 cursor-pointer border-0 bg-transparent p-0 text-sm font-semibold text-accent hover:text-accent-hover";
const dark = "h-12 cursor-pointer rounded-control border-0 bg-ink px-6 text-[15px] font-semibold text-white hover:bg-ink-soft";

/** Saved addresses (S-18, FR-020): add, edit, delete after confirming, choose the default. */
export function AddressBook({ addresses, zones, customer }: Props) {
  const t = useTranslations("addresses");
  const [open, setOpen] = useState<Open>(null);
  const [busy, start] = useTransition();
  const run = (action: () => Promise<void>, done: string) =>
    start(async () => {
      try {
        await action();
        setOpen(null);
        showToast(done);
      } catch {
        showToast(t("failed"));
      }
    });

  return (
    <>
      {addresses.length === 0 ? (
        <div className="flex flex-col items-start gap-4 rounded-card bg-surface p-5 lg:p-6">
          <p className="m-0 text-[15px]">{t("empty")}</p>
          <button type="button" className={dark} onClick={() => setOpen({ kind: "form", address: null })}>
            {t("add")}
          </button>
        </div>
      ) : (
        <>
          <ul aria-label={t("list")} className="m-0 grid list-none gap-3 p-0 lg:grid-cols-2">
            {addresses.map((a) => (
              <li key={a.id} className="flex flex-col gap-1.5 rounded-card bg-surface p-4 text-sm lg:p-5">
                <div className="flex items-center justify-between gap-3">
                  <strong className="min-w-0 break-words text-[15px] font-semibold">{a.details.name}</strong>
                  {a.isDefault && <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent">{t("default")}</span>}
                </div>
                <span dir="ltr" className="self-start">
                  {a.details.mobile}
                </span>
                {a.lines.map((l) => (
                  <span key={l} className="break-words leading-relaxed text-muted">
                    {l}
                  </span>
                ))}
                <div className="mt-auto flex flex-wrap gap-x-5">
                  <button type="button" className={link} aria-label={t("editFor", { name: a.details.name })} onClick={() => setOpen({ kind: "form", address: a })}>
                    {t("edit")}
                  </button>
                  <button type="button" className={link} aria-label={t("deleteFor", { name: a.details.name })} onClick={() => setOpen({ kind: "delete", address: a })}>
                    {t("delete")}
                  </button>
                  {!a.isDefault && (
                    <button type="button" className={link} disabled={busy} onClick={() => run(() => setDefaultAddress(a.id), t("defaultSaved"))}>
                      {t("setDefault")}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <button type="button" className={`${dark} lg:self-start`} onClick={() => setOpen({ kind: "form", address: null })}>
            {t("add")}
          </button>
        </>
      )}

      <Dialog open={open?.kind === "form"} onClose={() => setOpen(null)} title={open?.kind === "form" && open.address ? t("editTitle") : t("add")}>
        {open?.kind === "form" && <AddressForm address={open.address} zones={zones} customer={customer} first={addresses.length === 0} onSaved={() => setOpen(null)} />}
      </Dialog>
      <Dialog open={open?.kind === "delete"} onClose={() => setOpen(null)} title={t("deleteTitle")}>
        {open?.kind === "delete" && (
          <>
            <p className="m-0 text-[15px] leading-relaxed">{open.address.lines.join(t("separator"))}</p>
            <div className="flex flex-wrap gap-2.5">
              <button type="button" disabled={busy} className={`${dark} bg-sale hover:bg-warn-ink`} onClick={() => run(() => deleteAddress(open.address.id), t("deleted"))}>
                {t("deleteConfirm")}
              </button>
              <button type="button" className="h-12 cursor-pointer rounded-control border border-field bg-surface px-6 text-[15px] font-semibold text-ink hover:border-ink" onClick={() => setOpen(null)}>
                {t("cancel")}
              </button>
            </div>
          </>
        )}
      </Dialog>
    </>
  );
}

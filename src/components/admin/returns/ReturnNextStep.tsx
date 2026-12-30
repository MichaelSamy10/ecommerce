"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { approveReturn, markReturnRefunded, receiveReturn, refundReturn, rejectReturn } from "@/server/admin/return-actions";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { TextArea } from "@/components/ui/TextArea";
import { showToast } from "@/components/ui/Toast";
import { darkButton, lightButton, redButton, textButton } from "../styles";
import { useAdminAction } from "../useAdminAction";

type Props = {
  id: number;
  status: "requested" | "approved" | "received";
  /** refunded to the card through Paymob; otherwise by bank or wallet, outside the site */
  card: boolean;
  /** formatted */
  amount: string;
  /** where cash refunds go, e.g. "Bank account" */
  method: string;
  items: { id: number; label: string; canRestock: boolean }[];
  /** a card refund that went wrong, or another refund of the order waiting to be settled */
  problem: "failed" | "unclear" | "orderUnclear" | null;
  orderHref: string;
};

/**
 * The one thing to do next with a return (S-33, FR-031): approve or reject it, mark the items
 * received and choose what goes back on sale, then refund it.
 */
export function ReturnNextStep(props: Props) {
  const { status } = props;
  if (status === "requested") return <Review {...props} />;
  if (status === "approved") return <Receive {...props} />;
  return <Refund {...props} />;
}

function Problem({ text }: { text: string | null }) {
  return (
    <p role="alert" className="m-0 text-sm font-semibold text-sale empty:hidden">
      {text}
    </p>
  );
}

function Review({ id }: Props) {
  const t = useTranslations("admin.return");
  const approve = useAdminAction();
  const [open, setOpen] = useState(false);

  function onApprove(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (approve.busy) return;
    const note = String(new FormData(e.currentTarget).get("note") ?? "");
    approve.run(
      () => approveReturn({ id, note }),
      () => showToast(t("done.approved")),
    );
  }

  return (
    <>
      <form onSubmit={onApprove} noValidate className="flex flex-col items-start gap-3">
        <p className="m-0 text-[15px] text-ink-soft">{t("approveHint")}</p>
        <div className="w-full max-w-[480px]">
          <TextArea name="note" label={t("noteLabel")} optionalLabel={t("noteOptional")} maxLength={500} rows={2} />
        </div>
        <Problem text={approve.problem} />
        <div className="flex flex-wrap gap-2.5">
          <button type="submit" disabled={approve.busy} className={darkButton}>
            {t("approve")}
          </button>
          <button type="button" className="h-12 cursor-pointer rounded-control border border-field bg-surface px-6 text-[15px] font-semibold text-sale hover:border-sale" onClick={() => setOpen(true)}>
            {t("reject")}
          </button>
        </div>
      </form>
      <RejectDialog id={id} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function RejectDialog({ id, open, onClose }: { id: number; open: boolean; onClose: () => void }) {
  const t = useTranslations("admin.return");
  const { busy, problem, run, clear } = useAdminAction();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const note = String(new FormData(e.currentTarget).get("note") ?? "");
    run(
      () => rejectReturn({ id, note }),
      () => {
        onClose();
        showToast(t("done.rejected"));
      },
    );
  }

  return (
    <Dialog open={open} onClose={onClose} title={t("rejectTitle")}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <p className="m-0 text-[15px] leading-relaxed">{t("rejectText")}</p>
        <TextArea name="note" label={t("noteLabel")} maxLength={500} rows={3} onChange={clear} error={problem} />
        <div className="flex flex-wrap gap-2.5">
          <button type="submit" disabled={busy} className={redButton}>
            {t("rejectConfirm")}
          </button>
          <button type="button" className={lightButton} onClick={onClose}>
            {t("keep")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function Receive({ id, items }: Props) {
  const t = useTranslations("admin.return");
  const { busy, problem, run } = useAdminAction();
  const [open, setOpen] = useState(false);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const restock = new FormData(e.currentTarget).getAll("restock").map(Number);
    run(
      () => receiveReturn({ id, restock }),
      () => showToast(t("done.received")),
    );
  }

  return (
    <>
      <form onSubmit={onSubmit} noValidate className="flex flex-col items-start gap-3">
        <p className="m-0 text-[15px] text-ink-soft">{t("receiveHint")}</p>
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="sr-only">{t("restocked")}</legend>
          {items.map((i) => (
            <label key={i.id} className={`flex min-h-11 items-center gap-3 text-[15px] ${i.canRestock ? "cursor-pointer" : "text-muted"}`}>
              <input type="checkbox" name="restock" value={i.id} defaultChecked={i.canRestock} disabled={!i.canRestock} className="h-5 w-5 accent-accent" />
              <span className="flex flex-col">
                {i.label}
                {!i.canRestock && <span className="text-[13px]">{t("cantRestock")}</span>}
              </span>
            </label>
          ))}
        </fieldset>
        <Problem text={problem} />
        <div className="flex flex-wrap gap-2.5">
          <button type="submit" disabled={busy} className={darkButton}>
            {t("receive")}
          </button>
          {/* The items may never arrive: the return can still be turned down. */}
          <button type="button" className={textButton} onClick={() => setOpen(true)}>
            {t("reject")}
          </button>
        </div>
      </form>
      <RejectDialog id={id} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function Refund({ id, card, amount, method, problem: known, orderHref }: Props) {
  const t = useTranslations("admin.return");
  const { busy, problem, run, clear } = useAdminAction();

  if (card && (known === "unclear" || known === "orderUnclear")) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-control bg-warn-soft p-4 text-[15px] leading-relaxed text-warn-ink">
        <p className="m-0">{t(known)}</p>
        <Link href={orderHref} className={`${darkButton} no-underline hover:text-white`}>
          {t("openOrder")}
        </Link>
      </div>
    );
  }

  if (card) {
    const send = (byHand: boolean) =>
      run(
        () => refundReturn({ id, byHand }),
        () => showToast(t("done.refunded")),
      );
    return (
      <div className="flex flex-col items-start gap-3">
        {known === "failed" && !problem && (
          <p role="alert" className="m-0 text-sm font-semibold text-sale">
            {t("failed")}
          </p>
        )}
        <p className="m-0 text-[15px] text-ink-soft">{t("refundCardHint", { amount })}</p>
        <Problem text={problem} />
        <div className="flex flex-wrap gap-2.5">
          <button type="button" disabled={busy} className={darkButton} onClick={() => send(false)}>
            {t("refundCard", { amount })}
          </button>
          <button type="button" disabled={busy} className={textButton} onClick={() => send(true)}>
            {t("byHand")}
          </button>
        </div>
      </div>
    );
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const reference = String(new FormData(e.currentTarget).get("reference") ?? "");
    run(
      () => markReturnRefunded({ id, reference }),
      () => showToast(t("done.refunded")),
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col items-start gap-3">
      <p className="m-0 text-[15px] text-ink-soft">{t("refundCashHint", { amount, method: method.toLowerCase() })}</p>
      <div className="w-full max-w-[360px]">
        <Field label={t("reference")} name="reference" dir="ltr" autoComplete="off" maxLength={100} onChange={clear} error={problem} />
      </div>
      <button type="submit" disabled={busy} className={darkButton}>
        {t("markRefunded")}
      </button>
    </form>
  );
}

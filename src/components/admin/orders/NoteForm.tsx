"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { addNote } from "@/server/admin/order-actions";
import { TextArea } from "@/components/ui/TextArea";
import { lightButton } from "../styles";
import { useAdminAction } from "../useAdminAction";

/** Adds an internal note to an order (S-32). */
export function NoteForm({ number }: { number: number }) {
  const t = useTranslations("admin.order");
  const ref = useRef<HTMLFormElement>(null);
  const { busy, problem, run, clear } = useAdminAction();
  return (
    <form
      ref={ref}
      noValidate
      className="flex flex-col items-start gap-2.5 [&>div]:w-full"
      onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        const text = String(new FormData(e.currentTarget).get("note") ?? "");
        run(
          () => addNote(number, text),
          () => ref.current?.reset(),
        );
      }}
    >
      <TextArea name="note" label={t("noteLabel")} optionalLabel={t("noteHidden")} maxLength={1000} rows={2} error={problem} onChange={clear} />
      <button type="submit" disabled={busy} className={lightButton}>
        {t("addNote")}
      </button>
    </form>
  );
}

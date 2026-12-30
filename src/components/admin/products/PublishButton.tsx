"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { setPublished } from "@/server/admin/product-actions";
import { textButton } from "@/components/admin/styles";
import { useAdminAction } from "@/components/admin/useAdminAction";
import { showToast } from "@/components/ui/Toast";

/** Publish or Unpublish, on a line of the list (S-28). */
export function PublishButton({ id, name, published }: { id: number; name: string; published: boolean }) {
  const t = useTranslations("admin.products");
  const router = useRouter();
  const { busy, problem, run } = useAdminAction();
  const label = t(published ? "unpublish" : "publish");
  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        disabled={busy}
        aria-label={`${label}: ${name}`}
        className={textButton}
        onClick={() =>
          run(
            () => setPublished(id, !published),
            () => {
              showToast(t(published ? "unpublishedDone" : "publishedDone"));
              router.refresh();
            },
          )
        }
      >
        {label}
      </button>
      {problem && (
        <span role="alert" className="max-w-[240px] text-[13px] font-semibold text-sale">
          {problem}
        </span>
      )}
    </span>
  );
}

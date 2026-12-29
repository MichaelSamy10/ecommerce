"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { AdminResult } from "@/server/admin/auth";
import { showToast } from "@/components/ui/Toast";

type Refused = Extract<AdminResult, { ok: false }>;

/** Runs an admin action: whether it is running, and what went wrong in the admin's words. */
export function useAdminAction() {
  const t = useTranslations("admin.errors");
  const router = useRouter();
  const [busy, start] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);

  function run<T>(action: () => Promise<AdminResult<T>>, done?: (result: T) => void, refused?: (result: Refused) => void) {
    setProblem(null);
    start(async () => {
      try {
        const result = await action();
        if (result.ok) done?.(result);
        else if (result.error === "signedOut") {
          showToast(t("signedOut"));
          router.refresh(); // the page then asks to sign in
        } else {
          setProblem(t.has(result.error as "failed") ? t(result.error as "failed") : t("failed"));
          refused?.(result);
        }
      } catch {
        setProblem(t("failed"));
      }
    });
  }
  return { busy, problem, run, clear: () => setProblem(null) };
}

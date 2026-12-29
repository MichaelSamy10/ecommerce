"use client";

import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";

/**
 * Reloads the confirmation page's data every 5 seconds while a card payment is being confirmed,
 * and stops at `until` (when the order's 15 minutes run out, plus a minute), per S-11.
 */
export function RefreshWhilePending({ until }: { until: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (Date.now() > until) clearInterval(id);
      else router.refresh();
    }, 5000);
    return () => clearInterval(id);
  }, [router, until]);
  return null;
}

import { useTranslations } from "next-intl";
import type { ReturnStatus } from "@/server/orders";

const TONE: Record<ReturnStatus, string> = {
  requested: "bg-warn-soft text-warn-ink",
  approved: "bg-accent-soft text-accent",
  received: "bg-accent-soft text-accent",
  refunded: "bg-accent text-white",
  rejected: "bg-line-soft text-ink-soft",
};

/** A return's status as a small label (S-33). */
export function ReturnChip({ status }: { status: ReturnStatus }) {
  const t = useTranslations("admin.returns.tabs");
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${TONE[status]}`}>{t(status)}</span>;
}

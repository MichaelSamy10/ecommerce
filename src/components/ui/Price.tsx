import { useTranslations } from "next-intl";
import { formatAmount } from "@/lib/money";

/** "1,250 EGP" / "1,250 ج.م" — Western digits in both languages. */
export function useFormatPrice() {
  const t = useTranslations("money");
  return (piastres: number) => t("amount", { amount: formatAmount(piastres) });
}

type Props = {
  amount: number;
  compareAt?: number | null;
  className?: string;
  compareClassName?: string;
};

/** Price with an optional crossed-out compare-at price (sale price shown in the sale colour). */
export function Price({ amount, compareAt, className = "", compareClassName = "" }: Props) {
  const t = useTranslations("product");
  const format = useFormatPrice();
  if (!compareAt) return <span className={`font-semibold ${className}`}>{format(amount)}</span>;

  return (
    <span className="flex flex-wrap items-baseline gap-x-2">
      <span className={`font-semibold text-sale ${className}`}>{format(amount)}</span>
      <s className={`text-muted ${compareClassName}`}>
        <span className="sr-only">{t("was")} </span>
        {format(compareAt)}
      </s>
    </span>
  );
}

import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/Icon";
import { Price } from "@/components/ui/Price";

/** Product name and price, with the crossed-out compare price on sale (S-05). */
export function ProductHeader({ name, price, compareAt }: { name: string; price: number; compareAt: number | null }) {
  const t = useTranslations("productPage");
  return (
    <div className="flex flex-col gap-2.5">
      <h1 className="m-0 font-heading text-[22px] font-semibold leading-[1.45] lg:text-[32px] lg:leading-[1.3]">{name}</h1>
      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 lg:gap-x-3">
        <Price
          amount={price}
          compareAt={compareAt}
          className="text-[22px] lg:text-[26px]"
          compareClassName="text-[15px] lg:text-[17px]"
        />
        <span className="text-[13px] text-muted lg:text-sm">{t("vatIncluded")}</span>
      </div>
    </div>
  );
}

type DetailsProps = {
  description: string;
  materialCare: string;
  returnDays: number;
  finalSale: boolean;
};

/** Delivery and returns note, "Final sale" if set, description, material and care (S-05). */
export function ProductDetails({ description, materialCare, returnDays, finalSale }: DetailsProps) {
  const t = useTranslations("productPage");
  return (
    <>
      <div className="flex flex-col gap-2.5 rounded-[14px] bg-ground p-4 text-sm leading-relaxed">
        <h2 className="sr-only">{t("deliveryReturns")}</h2>
        <span className="flex items-center gap-2.5">
          <Icon name="truck" size={20} className="flex-none text-accent" />
          {t("delivery")}
        </span>
        {finalSale ? (
          <span className="flex items-center gap-2.5 font-semibold text-warn-ink">
            <Icon name="returns" size={20} className="flex-none" />
            {t("finalSale")}
          </span>
        ) : (
          <span className="flex items-center gap-2.5">
            <Icon name="returns" size={20} className="flex-none text-accent" />
            {t("returns", { days: returnDays })}
          </span>
        )}
      </div>

      <div className="flex flex-col">
        {description && <Section title={t("description")} text={description} />}
        {materialCare && <Section title={t("materialCare")} text={materialCare} />}
      </div>
    </>
  );
}

function Section({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col gap-1.5 border-t border-line py-4 last:border-b">
      <h2 className="m-0 text-[15px] font-semibold lg:text-base">{title}</h2>
      <p className="m-0 text-sm leading-[1.8] text-ink-soft lg:text-[15px] lg:leading-[1.7]">{text}</p>
    </div>
  );
}

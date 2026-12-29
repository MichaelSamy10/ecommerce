import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AccountFrame } from "@/components/store/account/AccountFrame";
import { TrackForm } from "@/components/store/order/TrackForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("track");
  return { title: t("title"), description: t("intro") };
}

/** Track order (S-12, J-12), for guests: the order number and mobile open the order. */
export default async function TrackPage() {
  const t = await getTranslations("track");
  return (
    <AccountFrame title={t("title")} intro={t("intro")}>
      <TrackForm />
    </AccountFrame>
  );
}

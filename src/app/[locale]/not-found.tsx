import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { StatusPage } from "@/components/store/StatusPage";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("notFoundTitle") };
}

/** 404 (S-24, FR-036): "We couldn't find this page" with search and Go to home. */
export default async function NotFound() {
  const t = await getTranslations("errors");
  return <StatusPage code="404" title={t("notFoundTitle")} text={t("notFoundText")} />;
}

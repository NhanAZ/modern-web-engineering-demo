import { notFound } from "next/navigation";
import "../globals.css";
import { SiteDocument } from "@/components/site-document";
import { siteMetadata } from "@/lib/site-metadata";

export const metadata = siteMetadata;

export const dynamicParams = false;

export function generateStaticParams() {
  return [{ locale: "vi" }, { locale: "en-gb" }];
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (locale !== "vi" && locale !== "en-gb") notFound();
  const language = locale === "vi" ? "vi-VN" : "en-GB";
  return <SiteDocument locale={language}>{children}</SiteDocument>;
}

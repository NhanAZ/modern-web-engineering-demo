import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import enMessages from "@/messages/en.json";
import viMessages from "@/messages/vi.json";
import { LocaleDocumentSync } from "@/components/locale-document-sync";

export const dynamicParams = false;

export function generateStaticParams() {
  return [{ locale: "vi" }, { locale: "en-gb" }];
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (locale !== "vi" && locale !== "en-gb") notFound();
  const language = locale === "vi" ? "vi-VN" : "en-GB";
  const messages = locale === "vi" ? viMessages : enMessages;
  return (
    <NextIntlClientProvider locale={language} messages={messages}>
      <LocaleDocumentSync />
      {children}
    </NextIntlClientProvider>
  );
}

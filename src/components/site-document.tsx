import { GeistSans } from "geist/font/sans";
import { NextIntlClientProvider } from "next-intl";
import { AppProviders } from "@/components/providers";
import { TooltipProvider } from "@/components/ui/tooltip";
import enMessages from "@/messages/en.json";
import viMessages from "@/messages/vi.json";

type SiteLocale = "en-US" | "en-GB" | "vi-VN";

const themeBootstrap = `try{var t=localStorage.getItem('daymark-theme')||'system';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.dataset.theme=d?'dark':'light';document.documentElement.style.colorScheme=d?'dark':'light'}catch(e){}`;

export function SiteDocument({ locale, children }: { locale: SiteLocale; children: React.ReactNode }) {
  const messages = locale === "vi-VN" ? viMessages : enMessages;

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className={GeistSans.variable}>
        <script id="theme-bootstrap" dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
        <AppProviders>
          <NextIntlClientProvider locale={locale} messages={messages}>
            <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
          </NextIntlClientProvider>
        </AppProviders>
      </body>
    </html>
  );
}

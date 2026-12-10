import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { NextIntlClientProvider } from "next-intl";
import { AppProviders } from "@/components/providers";
import { TooltipProvider } from "@/components/ui/tooltip";
import { brandMarkUrl } from "@/lib/brand-assets";
import enMessages from "@/messages/en.json";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://nhanaz.github.io/modern-web-engineering-demo/"),
  title: { default: "Daymark workspace", template: "%s | Daymark" },
  description: "Plan projects, assign tasks, and review upcoming work in Daymark.",
  applicationName: "Daymark",
  icons: { icon: [{ url: brandMarkUrl, type: "image/svg+xml", sizes: "any" }] },
  openGraph: {
    title: "Daymark workspace",
    description: "Plan projects, assign tasks, and review upcoming work in Daymark.",
    type: "website",
  },
};

const bootstrap = `try{var t=localStorage.getItem('daymark-theme')||'system';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.dataset.theme=d?'dark':'light';document.documentElement.style.colorScheme=d?'dark':'light';var p=location.pathname;document.documentElement.lang=/\\/vi(?:\\/|$)/.test(p)?'vi-VN':/\\/en-gb(?:\\/|$)/i.test(p)?'en-GB':'en-US'}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-US" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: bootstrap }} /></head>
      <body className={GeistSans.variable}>
        <AppProviders>
          <NextIntlClientProvider locale="en-US" messages={enMessages}>
            <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
          </NextIntlClientProvider>
        </AppProviders>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { NextIntlClientProvider } from "next-intl";
import { AppProviders } from "@/components/providers";
import { TooltipProvider } from "@/components/ui/tooltip";
import enMessages from "@/messages/en.json";
import "./globals.css";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

export const metadata: Metadata = {
  metadataBase: new URL("https://nhanaz.github.io/modern-web-engineering-demo/"),
  title: { default: "Daymark — good work, without the noise", template: "%s · Daymark" },
  description: "A clear, calm workspace for small teams to move projects and tasks forward.",
  applicationName: "Daymark",
  icons: { icon: `${basePath}/mark.svg` },
  openGraph: {
    title: "Daymark — good work, without the noise",
    description: "A clear, calm workspace for small teams to move projects and tasks forward.",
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

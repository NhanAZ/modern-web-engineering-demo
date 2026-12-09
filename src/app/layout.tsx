import type { Metadata } from "next";
import { AppProviders } from "@/components/providers";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

export const metadata: Metadata = {
  metadataBase: new URL("https://nhanaz.github.io/modern-web-engineering-demo/"),
  title: { default: "Daymark — work in motion", template: "%s · Daymark" },
  description: "A thoughtful workspace for teams that do their best work together.",
  applicationName: "Daymark",
  icons: { icon: `${basePath}/mark.svg` },
  openGraph: {
    title: "Daymark — work in motion",
    description: "A thoughtful workspace for teams that do their best work together.",
    type: "website",
  },
};

const themeBootstrap = `try{var t=localStorage.getItem('daymark-theme')||'system';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.dataset.theme=d?'dark':'light';document.documentElement.style.colorScheme=d?'dark':'light'}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeBootstrap }} /></head>
      <body>
        <AppProviders>
          <TooltipProvider delayDuration={350}>{children}</TooltipProvider>
        </AppProviders>
      </body>
    </html>
  );
}

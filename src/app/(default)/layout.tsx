import "../globals.css";
import { SiteDocument } from "@/components/site-document";
import { siteMetadata } from "@/lib/site-metadata";

export const metadata = siteMetadata;

export default function DefaultRootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <SiteDocument locale="en-US">{children}</SiteDocument>;
}
